"use client";
import { useFinder } from "@/lib/archershub/connection";
import { useGlobalStore } from "@/stores/useGlobalStore";
export function useAcademicTerm() {
  const connection = useFinder((s) => s.connection);
  const context = connection?.context;
  const courses = useGlobalStore((s) => s.courses);
  return {
    connection,
    outdated: courses.some(
      (c) =>
        !c.isCustom &&
        (c.termId !== context?.termId || c.campus !== context?.campus)
    ),
  };
}
export type TermControl = ReturnType<typeof useAcademicTerm>;
export function AcademicTermSelect({ term }: { term: TermControl }) {
  const context = term.connection?.context;
  if (!term.connection) return null;
  return (
    <div role="status" className="space-y-1 text-sm">
      {context && (
        <p>
          {context.campus} · {context.term}
        </p>
      )}
      {term.outdated && (
        <p>
          Existing courses are from another campus, term or mode. Update Courses
          replaces them and resets affected section choices.
        </p>
      )}
    </div>
  );
}
