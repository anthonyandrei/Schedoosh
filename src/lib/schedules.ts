import {
  Class,
  Course,
  CourseGroup,
  Filter,
  Schedule,
  UserSchedule,
} from "./definitions";
import { ColorsEnum, ColorsEnumSchema, DaysEnum } from "./enums";
import { militaryTimeToMinutes } from "./utils";

export const MAX_SCHEDULES = 2048; // Maximum number of schedules to generate

export function getRandomColors(courses: string[]): Record<string, ColorsEnum> {
  const availableColors = [...ColorsEnumSchema.options];
  const courseColors: Record<string, ColorsEnum> = {};

  courses.forEach((course) => {
    if (availableColors.length === 0) {
      // If we run out of colors, we just reset the available colors.
      availableColors.push(...ColorsEnumSchema.options);
    }

    const randomIndex = Math.floor(Math.random() * availableColors.length);
    const color = availableColors.splice(randomIndex, 1)[0];
    courseColors[course] = color;
  });

  return courseColors;
}

function filterInitialData(courses: Class[][], filter: Filter): Class[][] {
  return courses.map((course) =>
    course.filter((courseClass) => {
      const isSchedInvalid = courseClass.schedules.some((sched) => {
        // If it's an unknown day, then we just let it pass through.
        if (sched.day === "U") return false;

        // If the day is F2F and the user doesn't want F2F on that day, remove it.
        const isF2F = !sched.isOnline || courseClass.modality === "F2F";
        if (isF2F && !filter.general.daysInPerson.includes(sched.day))
          return true;

        const { start, end, modalities } = filter.specific[sched.day];

        return (
          sched.start < start ||
          sched.end > end ||
          !modalities.includes(courseClass.modality)
        );
      });

      // Keep the class if it passes both the schedule and modality filters
      return !isSchedInvalid;
    })
  );
}

export function filterGeneratedSchedules(schedules: Class[][], filter: Filter) {
  return schedules.filter((sched) => {
    // 1. We reduce the scheds into a per day basis to do this easier.
    const deconstructed = sched.reduce<Record<DaysEnum, Schedule[]>>(
      (acc, curr) => {
        for (const classSched of curr.schedules) {
          if (classSched.day === "U") continue;
          acc[classSched.day].push(classSched);
        }
        return acc;
      },
      { M: [], T: [], W: [], H: [], F: [], S: [] }
    );

    // 2. We check each of the days one by one to see if any of them violate the
    // given filters.
    const isInvalid = Object.entries(deconstructed).some(([day, classes]) => {
      if (classes.length === 0) return false;

      const { maxPerDay, maxConsecutive } = filter.specific[day as DaysEnum];
      if (classes.length > maxPerDay) return true;
      if (classes.length < maxConsecutive) return false;

      let consecutive = 1;
      classes.sort((a, b) => a.start - b.start);

      for (let i = 1; i < classes.length; i++) {
        const remaining = classes.length - (i + 1);

        const previousEnd = militaryTimeToMinutes(classes[i - 1].end);
        const currentStart = militaryTimeToMinutes(classes[i].start);
        const timeDifference = currentStart - previousEnd;

        // If the time difference is LTE to 15, they're consecutive.
        // But if it's not, we reset back to 1 class.
        if (timeDifference <= 15) {
          consecutive += 1;
        } else {
          consecutive = 1;
        }

        if (consecutive > maxConsecutive) {
          return true;
        }

        // Early exit when there's not enough classes left to go over the maximum
        if (remaining + consecutive < maxConsecutive) return false;
      }

      return false;
    });

    return !isInvalid;
  });
}

// Visit the skip branch first to preserve the existing group order.
function* generateCombinations(
  courses: Course[],
  pick: number,
  index = 0,
  chosen: Course[] = []
): Generator<Course[]> {
  const needed = pick - chosen.length;
  if (needed === 0) {
    yield chosen;
  } else if (courses.length - index <= needed) {
    yield [...chosen, ...courses.slice(index)];
  } else {
    yield* generateCombinations(courses, pick, index + 1, chosen);
    yield* generateCombinations(courses, pick, index + 1, [
      ...chosen,
      courses[index],
    ]);
  }
}

function* courseSelections(
  groups: { courses: Course[]; pick: number }[],
  selected: Course[],
  index = 0
): Generator<Course[]> {
  if (index === groups.length) {
    yield selected;
    return;
  }

  const { courses, pick } = groups[index];
  for (const choice of generateCombinations(courses, pick)) {
    yield* courseSelections(groups, [...selected, ...choice], index + 1);
  }
}

export function createGroupedSchedules({
  groups,
  courses,
  filter,
}: {
  groups: CourseGroup[];
  courses: Course[];
  filter?: Filter;
}) {
  const ungroupedCourses = courses.filter(
    (course) => !course.group || course.group === "Ungrouped"
  );
  let overflow = false;

  const populatedGroups = groups
    .map(({ name, pick }) => ({
      courses: courses.filter((course) => course.group === name),
      pick,
    }))
    .filter((group) => group.courses.length && group.pick > 0);

  const generatedSchedules: UserSchedule[] = [];
  let generatedColors: Record<string, ColorsEnum> = {};
  const errorTally: Record<string, number> = {};

  for (const selection of courseSelections(populatedGroups, ungroupedCourses)) {
    if (!selection.length) continue;
    const { schedules, colors, error } = createSchedules(
      selection.map((course) => course.classes),
      MAX_SCHEDULES - generatedSchedules.length,
      filter
    );

    if (error) errorTally[error] = (errorTally[error] || 0) + 1;

    const newLength = generatedSchedules.length + schedules.length;
    if (newLength > MAX_SCHEDULES) {
      overflow = true;
      break;
    }
    if (schedules.length && schedules[0].classes.length > 0) {
      generatedSchedules.push(...schedules);
      generatedColors = { ...generatedColors, ...colors };
    }
  }

  const formattedSchedules = generatedSchedules.map((sched, i) => ({
    ...sched,
    name: `Schedule ${i + 1}`,
  }));

  let error: "overflow" | string[] | undefined;
  if (overflow) {
    error = "overflow";
  } else if (formattedSchedules.length === 0) {
    const topErrors = Object.entries(errorTally)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map((entry) => entry[0]);

    error = topErrors;
  }

  return {
    schedules: formattedSchedules,
    colors: generatedColors,
    error,
  };
}

function createSchedules(
  courses: Class[][],
  remaining: number,
  filter?: Filter
): {
  schedules: UserSchedule[];
  colors: Record<string, ColorsEnum>;
  error?: string;
} {
  // This will let us know what caused 0 schedules.
  // Key = cause, Value = number of times it happened.
  const errorTally: Record<string, number> = {};

  const createdScheds: Class[][] = [];

  if (filter) {
    courses = filterInitialData(courses, filter);
  }

  if (courses.some((course) => course.length === 0)) {
    return {
      schedules: [],
      colors: {},
      error: "Filter: Start/End Time or Modalities",
    };
  }

  const selected: Class[] = [];
  let rejectedByFilter = false;

  // Only retain accepted results. One extra valid result proves overflow.
  function visit(index: number): boolean {
    if (index === courses.length) {
      if (filter && !filterGeneratedSchedules([selected], filter).length) {
        rejectedByFilter = true;
        return false;
      }
      createdScheds.push([...selected]);
      return createdScheds.length > remaining;
    }

    const sections = courses[index];
    // The previous breadth-first search reversed the partial schedules at each step.
    const reverse = (courses.length - index) % 2 === 0;
    for (let i = 0; i < sections.length; i++) {
      const section = sections[reverse ? sections.length - 1 - i : i];
      const conflict = selected.find((other) =>
        doClassesOverlap(section.schedules, other.schedules)
      );
      if (conflict) {
        const pair = `${section.course}-${conflict.course}`;
        errorTally[pair] = (errorTally[pair] ?? 0) + 1;
        continue;
      }

      selected.push(section);
      const overflow = visit(index + 1);
      selected.pop();
      if (overflow) return true;
    }
    return false;
  }

  visit(0);
  if (!createdScheds.length && rejectedByFilter) {
    return {
      schedules: [],
      colors: {},
      error: "Filter: Consecutive or Max Courses",
    };
  }

  if (createdScheds.length === 0) {
    const highestErrorEntry = Object.entries(errorTally).reduce(
      (max, entry) => (entry[1] > max[1] ? entry : max),
      ["", 0]
    );

    return {
      schedules: [],
      colors: {},
      error: `Conflict: ${highestErrorEntry[0]}`,
    };
  }

  const courseNames = createdScheds[0].map((courseClass) => courseClass.course);
  const colors = getRandomColors(courseNames);

  const formattedSchedules: UserSchedule[] = createdScheds.map((sched, _i) => ({
    name: ``,
    classes: sched,
    colors: {},
  }));

  return { schedules: formattedSchedules, colors };
}

export function doClassesOverlap(sched1: Schedule[], sched2: Schedule[]) {
  const doSchedsOverlap = (sched1: Schedule, sched2: Schedule) => {
    // 915 - 1045 vs 730 - 930
    return sched1.start < sched2.end && sched2.start < sched1.end;
  };

  for (const currSched1 of sched1) {
    for (const currSched2 of sched2) {
      if (currSched1.day !== currSched2.day) continue;

      const overlap = doSchedsOverlap(currSched1, currSched2);
      if (overlap) return true;
    }
  }

  return false;
}
