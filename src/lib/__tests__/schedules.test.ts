import assert from "node:assert/strict";
import test from "node:test";
import type { Course, FilterOptions } from "../definitions";
import { createGroupedSchedules, MAX_SCHEDULES } from "../schedules";

function course(courseCode: string, count = 1, group?: string): Course {
  return {
    courseCode,
    group,
    lastFetched: new Date(0),
    classes: Array.from({ length: count }, (_, code) => ({
      code,
      course: courseCode,
      section: String(code),
      professor: "",
      schedules: [],
      enrolled: 0,
      enrollCap: 0,
      restriction: "",
      modality: "F2F",
      remarks: "",
    })),
  };
}

test("accepts exactly the result limit and stops on the next valid section", () => {
  const a = course("A", MAX_SCHEDULES);
  const result = createGroupedSchedules({ courses: [a], groups: [] });
  assert.equal(result.error, undefined);
  assert.equal(result.schedules.at(-1)?.name, "Schedule 2048");
  a.classes.push(a.classes[0]);
  Object.defineProperty(a.classes, MAX_SCHEDULES + 1, {
    get() {
      throw new Error("Read past overflow");
    },
  });
  assert.equal(
    createGroupedSchedules({ courses: [a], groups: [] }).error,
    "overflow"
  );
});

test("streams group choices and stops across groups at the shared limit", () => {
  const groups = Array.from({ length: 24 }, (_, i) => ({
    name: String(i),
    pick: 1,
  }));
  const courses = groups.flatMap(({ name }) => [
    course(`${name}A`, 1, name),
    course(`${name}B`, 1, name),
  ]);
  assert.equal(createGroupedSchedules({ courses, groups }).error, "overflow");
});

test("preserves schedule numbering order and excludes disabled courses", () => {
  const result = createGroupedSchedules({
    courses: [
      course("A", 2),
      course("B", 2),
      course("C", 1, "Disabled"),
      course("D", 1, "G"),
      course("E", 1, "G"),
    ],
    groups: [{ name: "G", pick: 1 }],
  });
  assert.deepEqual(
    result.schedules.map((s) =>
      s.classes.map((c) => c.course + c.code).join("")
    ),
    [
      "A0B1E0",
      "A0B0E0",
      "A1B1E0",
      "A1B0E0",
      "A0B1D0",
      "A0B0D0",
      "A1B1D0",
      "A1B0D0",
    ]
  );
});

test("only valid schedules count toward overflow and conflicts remain distinguishable", () => {
  const a = course("A"),
    b = course("B", MAX_SCHEDULES + 1);
  const monday = {
    day: "M" as const,
    start: 900,
    end: 1000,
    isOnline: false,
    date: "",
    room: "",
  };
  a.classes[0].schedules = [monday];
  for (const section of b.classes) section.schedules = [monday];
  const courses = [a, b];
  assert.deepEqual(createGroupedSchedules({ courses, groups: [] }).error, [
    "Conflict: B-A",
  ]);
  for (const section of b.classes)
    section.schedules = [{ ...monday, start: 1100, end: 1200 }];
  const opts: FilterOptions = {
    enabled: true,
    start: 0,
    end: 2400,
    maxPerDay: 1,
    maxConsecutive: 1,
    modalities: ["F2F"],
    daysInPerson: ["M", "T"],
  };
  const filter = {
    general: opts,
    specific: { M: opts, T: opts, W: opts, H: opts, F: opts, S: opts },
  };
  assert.deepEqual(
    createGroupedSchedules({ courses, groups: [], filter }).error,
    ["Filter: Consecutive or Max Courses"]
  );
  b.classes[0].schedules = [{ ...monday, day: "T" }];
  const result = createGroupedSchedules({ courses, groups: [], filter });
  assert.equal(result.error, undefined);
  assert.equal(result.schedules.length, 1);
});
