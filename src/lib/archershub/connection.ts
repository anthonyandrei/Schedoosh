import { toast } from "sonner";
import { z } from "zod";
import { create } from "zustand";
import type { Course } from "../definitions";
import { getMockCourse } from "./demo";
import {
  contextSchema,
  type FinderContext,
  fromFinder,
  rowSchema,
} from "./finder";

const portal = "https://archershub.dlsu.edu.ph";
const id = z.string().uuid();
const request = z.number().int().positive();
const reply = z.discriminatedUnion("kind", [
  z.object({ id, kind: z.literal("status"), context: contextSchema }).strict(),
  z
    .object({
      id,
      kind: z.literal("result"),
      request,
      rows: z.array(rowSchema).max(2000),
    })
    .strict(),
  z
    .object({
      id,
      kind: z.literal("error"),
      request,
      reason: z.literal("unknown"),
    })
    .strict(),
  z
    .object({
      id,
      kind: z.literal("end"),
      reason: z.enum(["changed", "closed", "timeout", "layout"]),
    })
    .strict(),
]);
export interface Connection {
  context?: FinderContext;
  lookup: (code: string) => Promise<Course>;
  disconnect: () => void;
}
export const useFinder = create<{ connection?: Connection }>(() => ({}));
export function startDemo() {
  useFinder.getState().connection?.disconnect();
  useFinder.setState({
    connection: {
      lookup: async (code) => getMockCourse(code),
      disconnect: () => useFinder.setState({ connection: undefined }),
    },
  });
}

export function connectFinder() {
  const token = location.hash.slice("#finder=".length);
  if (!location.hash.startsWith("#finder=") || !id.safeParse(token).success)
    return;
  const source: Window = window.opener;
  if (!source) {
    toast.error("Allow popups and reconnect from Course Finder.");
    return;
  }
  let last = Date.now();
  let sequence = 0;
  let pending:
    | {
        code: string;
        resolve: (course: Course) => void;
        reject: (error: Error) => void;
        timer: number;
      }
    | undefined;
  let connection: Connection | undefined;
  const send = (body: object) =>
    source.postMessage({ id: token, ...body }, portal);
  function disconnect(message?: string) {
    clearInterval(interval);
    window.removeEventListener("message", receive);
    window.removeEventListener("pagehide", leave);
    send({ kind: "disconnect" });
    clearTimeout(pending?.timer);
    pending?.reject(new Error(message || "Disconnected from Course Finder."));
    pending = undefined;
    if (connection === useFinder.getState().connection)
      useFinder.setState({ connection: undefined });
    if (message)
      toast.error(message, {
        description: "Run Connect to Schedoosh again from Course Finder.",
      });
  }
  function leave() {
    disconnect();
  }
  function lookup(code: string): Promise<Course> {
    return new Promise((resolve, reject) => {
      if (!/^[-A-Z0-9]{3,12}$/.test(code))
        throw new Error("Enter a valid course code.");
      if (pending) throw new Error("Wait for the current search to finish.");
      if (
        !connection ||
        connection !== useFinder.getState().connection ||
        source.closed
      )
        throw new Error("Reconnect from Course Finder.");
      pending = {
        code,
        resolve,
        reject,
        timer: window.setTimeout(
          () => disconnect("Course Finder timed out."),
          45000
        ),
      };
      send({ kind: "lookup", request: ++sequence, code });
    });
  }
  function receive(event: MessageEvent) {
    if (
      event.origin !== portal ||
      event.source !== source ||
      event.data?.id !== token
    )
      return;
    const parsed = reply.safeParse(event.data);
    if (!parsed.success) return;
    const msg = parsed.data;
    if (msg.kind === "end") {
      disconnect(
        {
          changed: "Campus or term changed.",
          closed: "Course Finder closed or signed out.",
          timeout: "Course Finder timed out.",
          layout: "Could not read the Course Finder table.",
        }[msg.reason]
      );
      return;
    }
    if (msg.kind === "status") {
      last = Date.now();
      if (connection) {
        if (JSON.stringify(connection.context) !== JSON.stringify(msg.context))
          disconnect("Campus or term changed.");
        return;
      }
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search
      );
      useFinder.getState().connection?.disconnect();
      connection = { context: msg.context, lookup, disconnect: leave };
      useFinder.setState({ connection });
      return;
    }
    if (!connection?.context || !pending || msg.request !== sequence) return;
    const task = pending;
    pending = undefined;
    clearTimeout(task.timer);
    if (msg.kind === "error")
      return task.reject(
        new Error("Unknown course code in this campus and term.")
      );
    if (!msg.rows.length)
      return task.reject(new Error("No sections are listed for this course."));
    try {
      task.resolve(fromFinder(task.code, connection.context, msg.rows));
    } catch {
      task.reject(
        new Error("Could not read the sections. Check Course Finder.")
      );
    }
  }
  const interval = setInterval(() => {
    if (source.closed || Date.now() - last > 20000)
      disconnect("Lost the Course Finder connection.");
  }, 2000);
  window.addEventListener("pagehide", leave);
  window.addEventListener("message", receive);
  send({ kind: "ready" });
  return leave;
}
