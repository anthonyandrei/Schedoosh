export class ArchersHubParseError extends Error {
  constructor(
    message = "Failed to parse course data from ArchersHub response.",
    public rawPayload?: unknown
  ) {
    super(message);
    this.name = "ArchersHubParseError";
  }
}

// Raw meeting schedule structure from ArchersHub API
export interface RawArchersHubMeeting {
  day?: string;
  days?: string;
  start_time?: string | number;
  startTime?: string | number;
  end_time?: string | number;
  endTime?: string | number;
  time?: string;
  room?: string;
  facility?: string;
  date_range?: string;
  dateRange?: string;
  dates?: string;
  is_online?: boolean;
  isOnline?: boolean;
  type?: string; // LEC, LAB, etc.
}

// Raw Section structure from ArchersHub API
export interface RawArchersHubSection {
  course_code?: string;
  courseCode?: string;
  course?: string;
  subject?: string;
  catalog_number?: string;
  section?: string;
  section_name?: string;
  sectionName?: string;
  class_number?: number | string;
  classNumber?: number | string;
  class_code?: number | string;
  classCode?: number | string;
  code?: number | string;
  call_number?: number | string;
  professor?: string;
  faculty?: string;
  instructor?: string;
  instructor_name?: string;
  enrolled?: number | string;
  enrl_tot?: number | string;
  enrolled_count?: number | string;
  capacity?: number | string;
  cap?: number | string;
  enrl_cap?: number | string;
  enroll_cap?: number | string;
  max_enrolled?: number | string;
  modality?: string;
  instruction_mode?: string;
  delivery_mode?: string;
  remarks?: string;
  notes?: string;
  comments?: string;
  restriction?: string;
  restrictions?: string;
  reserved?: string;
  rooms?: string[];
  schedules?: RawArchersHubMeeting[];
  meetings?: RawArchersHubMeeting[];
  time_slots?: RawArchersHubMeeting[];
  day?: string;
  time?: string;
  room?: string;
}
