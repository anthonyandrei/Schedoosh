import { z } from "zod";
import { deriveModality } from "../utils";
import {
  buildCourseObject,
  mergeSchedules,
  parseDays,
  parseTimeRange,
} from "./parsers";

const field = z.string().max(4096);
export const contextSchema = z
  .object({
    campus: field.min(1),
    term: field.min(1),
    termId: z.number().int().positive(),
  })
  .strict();
export type FinderContext = z.infer<typeof contextSchema>;
export const rowSchema = z
  .object({
    variant: field,
    section: field.min(1),
    professor: field,
    units: field,
    type: field,
    availability: field,
    remarks: field,
    schedule: field,
  })
  .strict();
type Row = z.infer<typeof rowSchema>;

function meetings(text: string) {
  return mergeSchedules(
    text.split(/[|\n]|\]\s*(?=\[)/).flatMap((part) => {
      const match = part
        .replace(/[[\]]/g, "")
        .trim()
        .match(
          /^([a-z, /]+?)\s*-?\s*(\d{1,2}:?\d{2}\s*(?:AM|PM)?\s*[-–]\s*\d{1,2}:?\d{2}\s*(?:AM|PM)?)\s*:?(.*)$/i
        );
      if (!match) {
        if (/^(?:TBA|N\/A|NONE|UNASSIGNED|-+)?$/i.test(part.trim())) return [];
        throw new Error("Unreadable meeting in Course Finder.");
      }
      const [, days, time, place] = match;
      const { start, end } = parseTimeRange(time);
      if (
        !/^(?:(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|[MTWHFSU])[, /]*)+$/i.test(
          days.trim()
        ) ||
        start >= end ||
        end > 2400 ||
        start % 100 >= 60 ||
        end % 100 >= 60
      )
        throw new Error("Invalid meeting in Course Finder.");
      const room = place.trim().replace(/^Room\s*-\s*/i, "");
      const isOnline = /^online$/i.test(room);
      return parseDays(days).map((day) => ({
        day,
        start,
        end,
        date: "",
        room: isOnline ? "Online" : room,
        isOnline,
      }));
    })
  );
}

export function fromFinder(
  courseCode: string,
  context: FinderContext,
  rows: Row[]
) {
  const unique = [
    ...new Map(
      rows.map((row) => [
        JSON.stringify([
          row.variant,
          row.section,
          row.type,
          row.units,
          row.professor,
          row.schedule,
        ]),
        row,
      ])
    ).values(),
  ];
  const classes = unique.map((row, index) => {
    const schedules = meetings(row.schedule);
    const [enrolled, enrollCap] =
      row.availability.match(/\d+/g)?.map(Number) ?? [];
    if (enrolled === undefined || enrollCap === undefined)
      throw new Error(
        "Could not read section availability. Check Course Finder."
      );
    return {
      code: index + 1,
      course: courseCode,
      section: row.section,
      variant: row.variant,
      professor: row.professor,
      units: row.units ? Number.parseFloat(row.units) : undefined,
      type: row.type,
      enrolled,
      enrollCap,
      remarks: row.remarks,
      restriction: "",
      schedules,
      modality: deriveModality(schedules),
    };
  });
  return {
    ...buildCourseObject(courseCode, classes),
    termId: context.termId,
    termName: context.term,
    campus: context.campus,
  };
}
