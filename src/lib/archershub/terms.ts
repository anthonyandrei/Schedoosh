import type { RawArchersHubAcademicSession } from "./types";

export interface AcademicTerm {
  id: number;
  name: string;
  current: boolean;
}

export interface TermSelection {
  termId?: number | null;
  expectedTermId?: number;
}

export function parseTerms(
  sessions: RawArchersHubAcademicSession[]
): AcademicTerm[] {
  if (!Array.isArray(sessions)) return [];
  return sessions
    .filter(
      (s) =>
        Number.isSafeInteger(s?.ACADEMIC_SESSION_ID) &&
        typeof s.ACADEMIC_SESSION_NAME === "string" &&
        s.ACADEMIC_SESSION_NAME.trim()
    )
    .map((s) => ({
      id: s.ACADEMIC_SESSION_ID,
      name: s.ACADEMIC_SESSION_NAME,
      current: s.IS_CURRENT_SESSION === true,
    }));
}

export function resolveTerm(terms: AcademicTerm[], termId?: number | null) {
  if (termId != null) return terms.find((term) => term.id === termId);
  const current = terms.filter((term) => term.current);
  return current.length === 1 ? current[0] : undefined;
}
