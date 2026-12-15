import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchAcademicTerms,
  fetchMultipleCourses,
} from "../../../actions/course";
import sections from "../fixtures/sample-cfdata-response.json";
import courses from "../fixtures/sample-courselist-response.json";
import dropdown from "../fixtures/sample-dropdown-response.json";
import { clearCourseCache, scrapeCourseFromArchersHub } from "../scraper";

const cookie = "__Secure-SID=synthetic-test-session";
const [first, other] = dropdown.SessionDrp;

function mockPortal() {
  clearCourseCache();
  const original = globalThis.fetch;
  const calls: string[] = [];
  const data = structuredClone(dropdown);
  globalThis.fetch = (async (url, init) => {
    if (String(url).endsWith("GetAllDropDownList")) return Response.json(data);
    calls.push(String(init?.body));
    return Response.json(
      String(url).endsWith("GetCourseList") ? courses : sections
    );
  }) as typeof fetch;
  return {
    data,
    calls,
    restore: () => {
      globalThis.fetch = original;
      clearCourseCache();
    },
  };
}

test("automatic follows the live flag and overrides use separate cached offerings", async () => {
  const portal = mockPortal();
  try {
    const list = await fetchAcademicTerms(cookie);
    assert.deepEqual(
      list.terms?.map((t) => t.name),
      dropdown.SessionDrp.map((s) => s.ACADEMIC_SESSION_NAME)
    );
    const lookup = (termId?: number) =>
      scrapeCourseFromArchersHub("CCPROG1", cookie, { termId });
    assert.equal((await lookup()).course.termId, first.ACADEMIC_SESSION_ID);
    assert.equal((await lookup(other.ACADEMIC_SESSION_ID)).isCached, false);
    assert.equal((await lookup()).isCached, true);
    portal.data.SessionDrp[0].IS_CURRENT_SESSION = false;
    portal.data.SessionDrp[1].IS_CURRENT_SESSION = true;
    assert.equal((await lookup()).course.termId, other.ACADEMIC_SESSION_ID);
    assert.deepEqual(
      portal.calls.map((body) =>
        Number(new URLSearchParams(body).get("AcademicSession"))
      ),
      [155, 155, 157, 157]
    );
    await assert.rejects(
      scrapeCourseFromArchersHub("CCPROG1", cookie, { expectedTermId: 155 }),
      /changed/i
    );
  } finally {
    portal.restore();
  }
});

test("no current term or a removed override requires an explicit choice, even with cached data", async () => {
  const portal = mockPortal();
  try {
    portal.data.SessionDrp[0].IS_CURRENT_SESSION = false;
    const { course } = await scrapeCourseFromArchersHub("CCPROG1", cookie, {
      termId: 155,
    });
    await assert.rejects(
      scrapeCourseFromArchersHub("CCPROG1", cookie),
      /select a term/i
    );
    portal.data.SessionDrp.shift();
    const result = await fetchMultipleCourses([course], cookie, {
      termId: 155,
    });
    assert.match(result.error ?? "", /select a term/i);
    assert.equal(result.data, undefined);
    assert.equal(portal.calls.length, 2);
  } finally {
    portal.restore();
  }
});
