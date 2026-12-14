import { expect, test } from "@playwright/test";
import { connectedPlanner } from "../fixtures/finder";
import { MOCK_CCPROG1 } from "../fixtures/mock-courses";
import { seedStoreState } from "../fixtures/state-seeder";
import { SessionModalPage } from "../pages/session-modal.page";

test("offers a draggable bookmark without credential entry", async ({
  page,
}) => {
  const modal = new SessionModalPage(page);
  await modal.goto("/");
  await modal.open();
  await expect(
    page.getByRole("link", { name: "Connect to Schedoosh" })
  ).toHaveAttribute("href", /^javascript:/);
  await expect(modal.modal.getByRole("textbox")).toHaveCount(0);
});

test("removes legacy authentication and keeps saved schedules after reload", async ({
  page,
}) => {
  const modal = new SessionModalPage(page);
  await modal.goto("/");
  await seedStoreState(page, {
    courses: [MOCK_CCPROG1],
    sessionCookie: "legacy-marker",
    isAuthenticated: true,
    savedSchedules: [
      { name: "Monday", classes: MOCK_CCPROG1.classes, colors: {} },
    ],
  });
  await modal.goto("/");
  await expect(
    page.getByText("CCPROG1", { exact: true }).first()
  ).toBeVisible();
  const state = await page.evaluate(
    () =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const db = indexedDB.open("keyval-store");
        db.onsuccess = () => {
          const req = db.result
            .transaction("keyval")
            .objectStore("keyval")
            .get("global-state");
          req.onsuccess = () => {
            resolve(JSON.parse(req.result).state);
            db.result.close();
          };
          req.onerror = () => reject(req.error);
        };
      })
  );
  expect(state).not.toHaveProperty("sessionCookie");
  expect(state).not.toHaveProperty("isAuthenticated");
  expect(state.savedSchedules).toMatchObject([
    { name: "Monday", classes: MOCK_CCPROG1.classes },
  ]);
  await page.getByLabel("Course Code").fill("MANUAL");
  await page.getByRole("button", { name: "Add Course", exact: true }).click();
  await page.getByText("Add as Custom Course", { exact: true }).click();
  await expect(page.getByText("MANUAL", { exact: true }).first()).toBeVisible();
  await modal.activateDemoMode();
});
for (const action of ["reload", "close", "sign out", "reload planner"]) {
  test(`ends the connection on ${action}`, async ({ page }) => {
    const { planner } = await connectedPlanner(page);
    if (action === "close") await page.close();
    else if (action === "reload") await page.reload();
    else if (action === "reload planner") await planner.reload();
    else
      await page.evaluate(() => {
        const password = document.createElement("input");
        password.type = "password";
        document.body.replaceChildren(password);
      });
    await expect(
      planner.getByRole("button", { name: "Connect ArchersHub" })
    ).toBeVisible();
  });
}
