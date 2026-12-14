import assert from "node:assert/strict";
import test from "node:test";
import { classSchema, courseSchema } from "../../definitions";
import { getMockCourse } from "../demo";
import { fromFinder } from "../finder";
import nstp from "../fixtures/sample-cfdata-nstp101.json";
import sampleCourseResponse from "../fixtures/sample-course-response.json";
import {
  normalizeModality,
  parseArchersHubJson,
  parseDays,
  parseTimeRange,
  timeStringToMilitary,
} from "../parsers";

test("parseDays parses single and compound DLSU day codes correctly", () => {
  assert.deepEqual(parseDays("M"), ["M"]);
  assert.deepEqual(parseDays("T"), ["T"]);
  assert.deepEqual(parseDays("W"), ["W"]);
  assert.deepEqual(parseDays("H"), ["H"]);
  assert.deepEqual(parseDays("TH"), ["H"]);
  assert.deepEqual(parseDays("THS"), ["H", "S"]);
  assert.deepEqual(parseDays("MW"), ["M", "W"]);
  assert.deepEqual(parseDays("MWF"), ["M", "W", "F"]);
  assert.deepEqual(parseDays("TF"), ["T", "F"]);
  assert.deepEqual(parseDays("M-W-F"), ["M", "W", "F"]);
  assert.deepEqual(parseDays("T,TH"), ["T", "H"]);
  assert.deepEqual(parseDays("MON/WED"), ["M", "W"]);
  assert.deepEqual(parseDays("TBA"), ["M"]);
  assert.deepEqual(parseDays(""), ["M"]);
});

test("timeStringToMilitary and parseTimeRange correctly convert all formats", () => {
  assert.equal(timeStringToMilitary("9:00 AM"), 900);
  assert.equal(timeStringToMilitary("09:00"), 900);
  assert.equal(timeStringToMilitary("1:30 PM"), 1330);
  assert.equal(timeStringToMilitary("12:00 PM"), 1200);
  assert.equal(timeStringToMilitary("12:00 AM"), 0);
  assert.equal(timeStringToMilitary("1415"), 1415);
  assert.equal(timeStringToMilitary("730"), 730);

  const t1 = parseTimeRange("0900 - 1030");
  assert.equal(t1.start, 900);
  assert.equal(t1.end, 1030);

  const t2 = parseTimeRange("9:00 AM - 10:30 AM");
  assert.equal(t2.start, 900);
  assert.equal(t2.end, 1030);

  const t3 = parseTimeRange("1:00 PM - 2:30 PM");
  assert.equal(t3.start, 1300);
  assert.equal(t3.end, 1430);

  const t4 = parseTimeRange("1300-1430");
  assert.equal(t4.start, 1300);
  assert.equal(t4.end, 1430);

  const t5 = parseTimeRange("0900 - 1215");
  assert.equal(t5.start, 900);
  assert.equal(t5.end, 1215);

  const t6 = parseTimeRange("TBA");
  assert.equal(t6.start, 0);
  assert.equal(t6.end, 0);
});

test("normalizeModality classifies modalities accurately", () => {
  assert.equal(normalizeModality("HYBRID"), "HYBRID");
  assert.equal(normalizeModality("Blended"), "HYBRID");
  assert.equal(normalizeModality("ONLINE"), "ONLINE");
  assert.equal(normalizeModality("Fully Online (Async)"), "ONLINE");
  assert.equal(
    normalizeModality("Predominantly Online"),
    "PREDOMINANTLY ONLINE"
  );
  assert.equal(normalizeModality("F2F"), "F2F");
  assert.equal(normalizeModality("Face-to-Face"), "F2F");
  assert.equal(normalizeModality("In-Person"), "F2F");
  assert.equal(normalizeModality("Tentative"), "TENTATIVE");
  assert.equal(normalizeModality(""), "F2F");
});

test("parseArchersHubJson parses sample-course-response.json into valid Class objects", () => {
  const classes = parseArchersHubJson(sampleCourseResponse);

  // Validate entire array against Zod schema
  const parsed = classSchema.array().parse(classes);
  assert.equal(parsed.length, 4);

  // Verify CCPROG1 section S11
  const ccprogS11 = parsed.find(
    (c) => c.course === "CCPROG1" && c.section === "S11"
  );
  assert.ok(ccprogS11);
  assert.equal(ccprogS11.code, 1024);
  assert.equal(ccprogS11.professor, "DELA CRUZ, JUAN");
  assert.equal(ccprogS11.modality, "HYBRID");
  assert.equal(ccprogS11.schedules.length, 2);
  assert.equal(ccprogS11.schedules[0].day, "M");
  assert.equal(ccprogS11.schedules[0].start, 900);
  assert.equal(ccprogS11.schedules[0].end, 1030);
  assert.equal(ccprogS11.schedules[0].room, "LS210");
  assert.equal(ccprogS11.schedules[1].day, "W");
  assert.equal(ccprogS11.schedules[1].start, 900);
  assert.equal(ccprogS11.schedules[1].end, 1200);
  assert.equal(ccprogS11.schedules[1].room, "G304B");

  // Verify GEETHIC section Z01
  const geethic = parsed.find((c) => c.course === "GEETHIC");
  assert.ok(geethic);
  assert.equal(geethic.modality, "ONLINE");
  assert.equal(geethic.schedules[0].day, "H");
  assert.equal(geethic.schedules[0].isOnline, true);
  assert.equal(geethic.schedules[0].start, 1100);
  assert.equal(geethic.schedules[0].end, 1230);
});

test("getMockCourse generates valid schema-compliant courses", () => {
  const course = getMockCourse("CCPROG1");
  assert.equal(course.courseCode, "CCPROG1");
  assert.ok(course.classes.length > 0);
  assert.doesNotThrow(() => courseSchema.parse(course));

  const customMock = getMockCourse("CSARCH1");
  assert.equal(customMock.courseCode, "CSARCH1");
  assert.ok(customMock.classes.length > 0);
  assert.doesNotThrow(() => courseSchema.parse(customMock));

  const gerizalMock = getMockCourse("GERIZAL");
  assert.equal(gerizalMock.courseCode, "GERIZAL");
  assert.ok(gerizalMock.classes.length > 0);
  assert.doesNotThrow(() => courseSchema.parse(gerizalMock));
});

test("Course Finder keeps blank teachers, weekly meetings and rooms", () => {
  const course = fromFinder(
    "GERIZAL",
    { campus: "Manila", term: "Term 2", termId: 2 },
    [
      {
        variant: "Rizal",
        section: "S11",
        professor: "",
        units: "3",
        type: "Lab",
        availability: "40/40",
        remarks: "",
        schedule:
          "[Friday - 07:30 AM - 09:00 AM  : Room - A] | [Friday - 07:30 AM - 09:00 AM  : Room - B] | [Monday - 10:00 AM - 11:00 AM  : ONLINE]",
      },
    ]
  );
  const c = course.classes[0];
  assert.equal(c.professor, "");
  assert.equal(c.modality, "HYBRID");
  assert.equal(c.enrolled, 40);
  assert.deepEqual(
    c.schedules.map((s) => [s.day, s.room, s.date, s.start]),
    [
      ["F", "A, B", "", 730],
      ["M", "Online", "", 1000],
    ]
  );
});

test("same-code listings keep all six NSTP sections, including zero-unit classes", () => {
  const rows = Object.values(nstp)
    .flat()
    .map((r) => ({
      variant: r.SUBJECT_NAME.slice(10),
      section: r.SECTION_NAME,
      professor: r.MAIN_TEACHER,
      units: String(r.CREDITS),
      type: r.SUBJECT_TYPE,
      availability: `${r.ENLISTED}/${r.CAPACITY}`,
      remarks: r.SECTION_REMARK,
      schedule: r.SCHEDULE,
    }));
  const { classes } = fromFinder(
    "NSTP101",
    { campus: "Manila", term: "Term 1", termId: 155 },
    [...rows, rows[0]]
  );
  assert.deepEqual(
    classes.map((c) => c.section),
    ["C07B", "C08A", "A51C", "A52D", "S50A", "S50B"]
  );
  assert.equal(classes[0].units, 0);
  assert.equal(classes[0].schedules[0].day, "S");
});
test("unassigned rooms and missing schedules stay unassigned", () => {
  const row = {
    variant: "Art",
    section: "A",
    professor: "",
    units: "3",
    type: "Lab",
    availability: "10/30",
    remarks: "",
    schedule: "",
  };
  const { classes } = fromFinder(
    "GEARTAP",
    { campus: "Manila", term: "Term 2", termId: 156 },
    [row, { ...row, section: "B", schedule: "[MONDAY - 07:30 AM - 09:00 AM]" }]
  );
  assert.deepEqual(classes[0].schedules, []);
  assert.equal(classes[1].schedules[0].room, "");
});

test("rejects a partial schedule instead of silently losing conflicts", () => {
  assert.throws(() =>
    fromFinder("GEARTAP", { campus: "Manila", term: "Term 2", termId: 2 }, [
      {
        variant: "Arts",
        section: "S12",
        professor: "",
        type: "Lab",
        units: "3",
        availability: "40/40",
        remarks: "",
        schedule: "[MONDAY - 09:00 AM - 10:00 AM] | broken meeting",
      },
    ])
  );
});

test("overlapping listings update availability without merging different meetings", () => {
  const row = {
    variant: "Arts",
    section: "A",
    professor: "",
    units: "3",
    type: "Lecture",
    availability: "10/30",
    remarks: "",
    schedule: "MONDAY - 09:00 AM - 10:00 AM",
  };
  const { classes } = fromFinder(
    "GEARTAP",
    { campus: "Manila", term: "Term 2", termId: 156 },
    [
      row,
      { ...row, availability: "11/30" },
      { ...row, schedule: "FRIDAY - 09:00 AM - 10:00 AM" },
    ]
  );
  assert.deepEqual(
    classes.map((c) => [c.enrolled, c.schedules[0].day]),
    [
      [11, "M"],
      [10, "F"],
    ]
  );
});
