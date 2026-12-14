import { expect, type Page } from "@playwright/test";
import { CourseImportPage } from "../pages/course-import.page";
import { SessionModalPage } from "../pages/session-modal.page";
export const portal = "https://archershub.dlsu.edu.ph/CourseFinder";
export async function openFinder(page: Page) {
  const modal = new SessionModalPage(page);
  await modal.goto("/");
  await modal.open();
  const link = page.getByRole("link", { name: "Connect to Schedoosh" });
  await expect(link).toHaveAttribute("href", /^javascript:/);
  const bookmark = await link.getAttribute("href");
  await page.context().route(portal, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `
<label>Campus<select><option value="7">Manila</option></select></label>
<label>Academic Session<select><option value="155">Term 2</option><option value="156">Term 3</option></select></label>
<label>Course<select><option value="1">GERIZAL - Empty</option><option value="2">GERIZAL - Rizal</option><option value="3">GEARTAP - Arts</option><option value="4">EMPTY - Empty</option><option value="5">SLOW - Slow</option></select></label>
<button id="search">Search</button><button onclick="document.title='Enrolled'">Add</button>
<table><thead><tr><th>Type</th><th>Section</th><th>Teacher</th><th>Units</th><th>Schedule</th><th>Enlisted / Capacity</th><th>Remarks</th></tr></thead><tbody></tbody></table>
<script>
document.cookie='session=private-test-marker'
search.onclick=()=>{
const option=document.querySelectorAll('select')[2].value
if(option==='5')return
const table=document.querySelector('table')
table.setAttribute('aria-busy','true')
const body=table.tBodies[0]
body.innerHTML='<tr><td>No records found</td></tr>'
setTimeout(()=>{
body.innerHTML=['1','4'].includes(option)?'<tr><td>No records found</td></tr>':'<tr><td>Lab</td><td>S1'+option+'</td><td></td><td>3</td><td>[ MONDAY - 09:00 AM - 10:00 AM : Room - A ]</td><td>40/40</td><td>Limited...</td></tr>'
table.setAttribute('aria-busy','false')
},0)
}
</script>`,
    })
  );
  await page.goto(portal);
  return async () => {
    await page.evaluate((url) => {
      location.href = url;
    }, bookmark as string);
  };
}
export async function connectedPlanner(page: Page) {
  const launch = await openFinder(page);
  const opened = page.waitForEvent("popup");
  await launch();
  const planner = await opened;
  const courses = new CourseImportPage(planner);
  await courses.waitForHydration();
  await expect(planner.getByText("Manila · Term 2")).toBeVisible();
  return { planner, courses };
}
