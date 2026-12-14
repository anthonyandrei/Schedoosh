import type { Course } from "../definitions";
import sampleCourseResponse from "./fixtures/sample-course-response.json";
import { buildCourseObject, parseArchersHubJson } from "./parsers";
export function getMockCourse(courseCode: string): Course {
  const upper = courseCode.trim().toUpperCase();

  // Check if course exists in sample fixture
  const fixtureSections = sampleCourseResponse.offerings.filter(
    (o) => o.course_code.toUpperCase() === upper
  );

  if (fixtureSections.length > 0) {
    const classes = parseArchersHubJson(fixtureSections, upper);
    return buildCourseObject(upper, classes, false);
  }

  // Generate dynamic realistic mock offerings for any valid course code
  const mockClasses = [
    {
      code: Math.floor(1000 + Math.random() * 8000),
      course: upper,
      section: "S11",
      professor: "DELA CRUZ, JUAN",
      schedules: [
        {
          day: "M" as const,
          start: 900,
          end: 1030,
          date: "Jan 6 - Apr 12, 2025",
          isOnline: false,
          room: "LS210",
        },
        {
          day: "W" as const,
          start: 900,
          end: 1030,
          date: "Jan 6 - Apr 12, 2025",
          isOnline: false,
          room: "LS210",
        },
      ],
      enrolled: 35,
      enrollCap: 40,
      restriction: "Open to all",
      modality: "F2F" as const,
      remarks: "Lecture",
      rooms: ["LS210", "LS210"],
    },
    {
      code: Math.floor(1000 + Math.random() * 8000),
      course: upper,
      section: "S12",
      professor: "SANTOS, MARIA",
      schedules: [
        {
          day: "T" as const,
          start: 1300,
          end: 1430,
          date: "Jan 6 - Apr 12, 2025",
          isOnline: false,
          room: "GK301",
        },
        {
          day: "F" as const,
          start: 1300,
          end: 1430,
          date: "Jan 6 - Apr 12, 2025",
          isOnline: false,
          room: "GK301",
        },
      ],
      enrolled: 38,
      enrollCap: 40,
      restriction: "Open to all",
      modality: "F2F" as const,
      remarks: "Lecture",
      rooms: ["GK301", "GK301"],
    },
    {
      code: Math.floor(1000 + Math.random() * 8000),
      course: upper,
      section: "Z01",
      professor: "REYES, JOSE",
      schedules: [
        {
          day: "H" as const,
          start: 1415,
          end: 1545,
          date: "Jan 6 - Apr 12, 2025",
          isOnline: true,
          room: "CANVAS-ONLINE",
        },
      ],
      enrolled: 40,
      enrollCap: 40,
      restriction: "Full online",
      modality: "ONLINE" as const,
      remarks: "Online asynchronous with weekly sync",
      rooms: ["CANVAS-ONLINE"],
    },
  ];

  return buildCourseObject(upper, mockClasses, false);
}
