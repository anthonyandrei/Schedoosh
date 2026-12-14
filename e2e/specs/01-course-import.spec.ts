import { expect, test } from "@playwright/test";
import { connectedPlanner, openFinder } from "../fixtures/finder";
import { CourseImportPage } from "../pages/course-import.page";
import { SessionModalPage } from "../pages/session-modal.page";

test.describe("Course Search, Import & Demo Mode Flow", () => {
  test("prompts user to connect ArchersHub when searching without session", async ({
    page,
  }) => {
    const coursePage = new CourseImportPage(page);
    await coursePage.goto("/");

    await coursePage.searchAndAddCourse("CCPROG1");
    await coursePage.expectToast(/haven't connected archershub/i);
  });

  test("allows activating Demo Mode and importing mock courses", async ({
    page,
  }) => {
    const sessionModal = new SessionModalPage(page);
    const coursePage = new CourseImportPage(page);

    await coursePage.goto("/");
    await sessionModal.activateDemoMode();

    await coursePage.searchAndAddCourse("CCPROG1");
    await coursePage.expectToast(/added|loaded/i);
    await coursePage.expectCourseInList("CCPROG1");
  });

  test("shows duplicate course error when adding an existing course", async ({
    page,
  }) => {
    const sessionModal = new SessionModalPage(page);
    const coursePage = new CourseImportPage(page);

    await coursePage.goto("/");
    await sessionModal.activateDemoMode();

    await coursePage.searchAndAddCourse("CCPROG1");
    await coursePage.expectCourseInList("CCPROG1");

    // Attempt to add duplicate course
    await coursePage.searchAndAddCourse("CCPROG1");
    await coursePage.expectToast(/duplicate course/i);
  });
});

test("reviews two courses, refreshes unchanged sections and disconnects", async ({
  page,
}) => {
  const { planner, courses } = await connectedPlanner(page);
  for (const code of ["GERIZAL", "GEARTAP"]) {
    await courses.searchAndAddCourse(code);
    const review = planner.getByRole("dialog");
    await expect(review).toContainText(
      code === "GERIZAL" ? "S12 · Rizal" : "S13 · Arts"
    );
    await expect(review).toContainText("Instructor unassigned");
    await expect(review).toContainText("40/40");
    await expect(review).toContainText("shortened");
    await review.getByRole("button", { name: "Add to planner" }).click();
    await courses.expectCourseInList(code);
  }
  const choice = planner.getByRole("checkbox", {
    name: "Select row",
    exact: true,
  });
  await choice.click();
  await courses.searchAndAddCourse("GERIZAL");
  await courses.expectToast(/duplicate course/i);
  await planner.getByRole("button", { name: "Course actions" }).click();
  await planner.getByText("Update Courses", { exact: true }).click();
  await courses.expectToast(/successfully updated/i);
  await expect(choice).toBeChecked();
  await planner.getByRole("button", { name: "ArchersHub connected" }).click();
  await planner.getByRole("button", { name: "Disconnect" }).click();
  await expect(
    planner.getByRole("button", { name: "Connect ArchersHub" })
  ).toBeVisible();
  expect(await page.title()).not.toBe("Enrolled");
});
test("distinguishes missing codes, empty sections and term changes", async ({
  page,
}) => {
  const { planner, courses } = await connectedPlanner(page);
  await courses.searchAndAddCourse("UNKNOWN");
  await courses.expectToast(/unknown course/i);
  await courses.searchAndAddCourse("EMPTY");
  await courses.expectToast(/no sections/i);
  await courses.searchAndAddCourse("SLOW");
  await page.getByLabel("Academic Session").selectOption("156");
  await courses.expectToast(/term changed/i);
  await expect(
    planner.getByRole("button", { name: "Connect ArchersHub" })
  ).toBeVisible();
});
test("explains blocked popups", async ({ page }) => {
  const launch = await openFinder(page);
  await page.evaluate(() => {
    window.open = () => null;
  });
  const dialog = page.waitForEvent("dialog");
  const running = launch();
  const prompt = await dialog;
  expect(prompt.message()).toMatch(/allow popups/i);
  await prompt.accept();
  await running;
});

test("rejects foreign windows, origins and stale replies during a pending lookup", async ({
  page,
}) => {
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(r.url(), r.postData() ?? ""));
  await page.context().addInitScript(() => {
    window.addEventListener("message", (event) => {
      if (
        event.data?.kind === "status" &&
        event.origin === "https://archershub.dlsu.edu.ph"
      ) {
        sessionStorage.setItem("test-id", event.data.id);
      }
      if (event.data?.kind === "lookup") document.title = event.data.code;
      if (
        event.data?.id &&
        JSON.stringify(event.data).includes("private-test-marker")
      )
        document.title = "Credential exposed";
    });
  });
  const { planner, courses } = await connectedPlanner(page);
  await courses.searchAndAddCourse("UNKNOWN");
  await courses.expectToast(/unknown course/i);
  await courses.searchAndAddCourse("SLOW");
  await expect(page).toHaveTitle("SLOW");
  await planner.evaluate(() => {
    const id = sessionStorage.getItem("test-id");
    const origin = "https://archershub.dlsu.edu.ph";
    const source = window.opener;
    const data = { id, kind: "end", reason: "closed" };
    for (const init of [
      { source: window, origin, data },
      { source, origin: location.origin, data },
      { source, origin, data: { ...data, extra: true } },
      { source, origin, data: { id, kind: "result", request: 1, rows: [] } },
    ]) {
      window.dispatchEvent(new MessageEvent<unknown>("message", init));
    }
  });
  await courses.searchAndAddCourse("GEARTAP");
  await expect(
    planner.getByRole("button", { name: "ArchersHub connected" })
  ).toBeVisible();
  await expect(page).toHaveTitle("SLOW");
  await expect(
    planner.getByText(/Course Finder timed out/i).first()
  ).toBeVisible({ timeout: 22000 });
  expect(sent.join(" ")).not.toContain("private-test-marker");
  expect(await planner.title()).not.toBe("Credential exposed");
});
