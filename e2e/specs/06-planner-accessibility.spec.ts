import { expect, test } from "@playwright/test";
import { MOCK_CCPROG1, MOCK_GEETHIC } from "../fixtures/mock-courses";
import { seedStoreState } from "../fixtures/state-seeder";
import { BasePage } from "../pages/base.page";

test.beforeEach(async ({ page }) => {
  const planner = new BasePage(page);
  await planner.goto();
  await seedStoreState(page, { courses: [MOCK_CCPROG1, MOCK_GEETHIC] });
  await planner.goto();
});

test.describe("Narrow course list", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("confirms before clearing all courses", async ({ page }) => {
    const actions = page.getByRole("button", { name: "Course actions" });
    const open = async () => {
      await actions.tap();
      await page.getByRole("menuitem", { name: "Remove Courses" }).tap();
      await expect(
        page.getByRole("dialog", { name: "Remove All Courses" })
      ).toBeVisible();
    };
    await open();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "CCPROG1" })).toBeVisible();
    await open();
    await page.getByRole("button", { name: "Remove all courses" }).tap();
    await expect(
      page.getByText("No courses yet", { exact: true })
    ).toBeVisible();
  });

  test("groups courses without a drag and removes by keyboard", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "CCPROG1", exact: true }).tap();
    await page.getByRole("menuitem", { name: "Group Courses" }).tap();
    await page.getByRole("button", { name: "Create New Group" }).tap();
    await page.getByPlaceholder("Enter group name").fill("Electives");
    await page.getByRole("button", { name: "Create", exact: true }).tap();
    await page.getByRole("button", { name: "Move CCPROG1 to" }).tap();
    await page.getByRole("menuitem", { name: "Electives" }).tap();
    const group = page
      .getByRole("heading", { name: "Electives" })
      .locator("../..");
    const remove = group.getByRole("button", { name: "Remove CCPROG1" });
    await expect(remove).toBeVisible();
    await remove.press("Enter");
    await expect(
      page.getByRole("button", { name: "Remove CCPROG1" })
    ).toHaveCount(0);
  });
});

test("keyboard reordering keeps the same course selected", async ({ page }) => {
  const actions = page.getByRole("button", { name: "Course actions" });
  await actions.press("Enter");
  await page
    .getByRole("menuitem", { name: "Move CCPROG1 down" })
    .press("Enter");
  await expect(page.getByRole("listitem").first()).toContainText("GEETHIC");
  await actions.press("Enter");
  await expect(
    page.getByRole("menuitem", { name: "Move CCPROG1 up" })
  ).toBeVisible();
});

test("schedule selection and zoom have accessible names", async ({ page }) => {
  await page.goto("/schedules");
  await page.getByRole("button", { name: "Generate Schedules" }).click();
  await expect(page.getByRole("combobox", { name: "Schedule" })).toHaveText(
    "Schedule 1"
  );
  await page.getByRole("button", { name: "Next schedule" }).press("Enter");
  await expect(page.getByRole("combobox", { name: "Schedule" })).toHaveText(
    "Schedule 2"
  );
  await expect(
    page.getByRole("button", { name: "Previous schedule" })
  ).toBeEnabled();
  await expect(
    page.getByRole("slider", { name: "Calendar zoom" })
  ).toBeVisible();
});

test("keyboard users can scroll through days and hours on narrow screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/schedules");
  await page.getByRole("button", { name: "Generate Schedules" }).click();
  const days = page.getByRole("region", { name: "Calendar days" });
  const hours = page.getByRole("region", { name: "Calendar hours" });
  await days.press("ArrowRight");
  await expect
    .poll(() => days.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  await hours.press("PageDown");
  await expect
    .poll(() => hours.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
});
