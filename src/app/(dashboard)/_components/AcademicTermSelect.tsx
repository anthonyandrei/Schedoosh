"use client";

import { RefreshCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchAcademicTerms } from "@/actions/course";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { resolveTerm } from "@/lib/archershub/terms";
import { useGlobalStore } from "@/stores/useGlobalStore";

type TermResponse = Awaited<ReturnType<typeof fetchAcademicTerms>>;

export function useAcademicTerm() {
  const cookie = useGlobalStore((s) => s.sessionCookie);
  const termId = useGlobalStore((s) => s.termId);
  const courses = useGlobalStore((s) => s.courses);
  const [revision, setRevision] = useState(0);
  const [response, setResponse] = useState<{
    cookie: string;
    result: TermResponse;
  }>();
  const live = !!cookie && cookie !== "DEMO" && cookie !== "MOCK_SESSION";
  const reload = () => {
    setResponse(undefined);
    setRevision((n) => n + 1);
  };

  useEffect(() => {
    if (!live) return;
    let active = true;
    fetchAcademicTerms(cookie)
      .catch(() => ({ error: "Could not load terms. Try again." }))
      .then((result) => {
        if (active) setResponse({ cookie, result });
      });
    return () => {
      active = false;
    };
  }, [cookie, live, revision]);

  const result = response?.cookie === cookie ? response.result : undefined;
  const terms = result?.terms ?? [];
  const resolved = resolveTerm(terms, termId);
  const visible = live && !result?.demo;
  const outdated =
    visible &&
    !!resolved &&
    courses.some((c) => !c.isCustom && c.termId !== resolved.id);
  const error =
    visible && !resolved
      ? (result?.error ??
        (!result
          ? "Loading academic terms…"
          : termId == null
            ? "ArchersHub has no single current term. Select a term."
            : "Your saved term is unavailable. Select a term."))
      : undefined;

  return {
    visible,
    terms,
    resolved,
    termId,
    reload,
    error,
    outdated,
    authExpired: result?.authExpired,
    options: visible ? { termId, expectedTermId: resolved?.id } : {},
  };
}

export type TermControl = ReturnType<typeof useAcademicTerm>;

export function AcademicTermSelect({ term }: { term: TermControl }) {
  const setTermId = useGlobalStore((s) => s.setTermId);
  const openSession = useGlobalStore((s) => s.setSessionModalOpen);
  if (!term.visible) return null;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label htmlFor="academic-term" className="font-medium text-sm">
          Academic term
        </label>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-6"
          aria-label="Reload academic terms"
          onClick={term.reload}
        >
          <RefreshCcw className="size-3.5" />
        </Button>
      </div>
      <Select
        disabled={!term.terms.length}
        value={
          term.termId == null
            ? "auto"
            : term.resolved
              ? String(term.termId)
              : ""
        }
        onValueChange={(value) =>
          setTermId(value === "auto" ? null : Number(value))
        }
      >
        <SelectTrigger id="academic-term" aria-describedby="term-status">
          <SelectValue placeholder="Select a term" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="auto">Automatic (current term)</SelectItem>
          {term.terms.map((t) => (
            <SelectItem key={t.id} value={String(t.id)}>
              {t.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div
        id="term-status"
        aria-live="polite"
        className="space-y-1 text-muted-foreground text-xs"
      >
        {term.error ?? (term.termId == null && term.resolved?.name)}
        {term.authExpired && (
          <Button
            type="button"
            variant="link"
            className="h-auto p-0"
            onClick={() => openSession(true)}
          >
            Reconnect ArchersHub
          </Button>
        )}
        {term.outdated && (
          <p>
            Existing courses are from another or unknown term. Choose Update
            Courses in the course list menu before adding courses. This resets
            section selections for courses that change terms.
          </p>
        )}
      </div>
    </div>
  );
}
