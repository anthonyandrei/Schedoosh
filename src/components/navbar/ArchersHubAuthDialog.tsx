"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { startDemo, useFinder } from "@/lib/archershub/connection";
import { useGlobalStore } from "@/stores/useGlobalStore";

export default function ArchersHubAuthDialog() {
  const open = useGlobalStore((s) => s.isSessionModalOpen);
  const setOpen = useGlobalStore((s) => s.setSessionModalOpen);
  const connection = useFinder((s) => s.connection);
  const [bookmark, setBookmark] = useState("");
  useEffect(() => {
    if (!open || bookmark) return;
    fetch("/course-finder.js")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.text();
      })
      .then((script) => {
        const code =
          location.origin === "http://localhost:3000"
            ? script.replace(
                "https://schedoosh.vercel.app",
                "http://localhost:3000"
              )
            : script;
        setBookmark(`javascript:${encodeURIComponent(code)}`);
      })
      .catch(() =>
        toast.error("Could not load the bookmark. Reopen this dialog to retry.")
      );
  }, [open, bookmark]);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {connection
          ? connection.context
            ? "ArchersHub connected"
            : "Demo Mode"
          : "Connect ArchersHub"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>ArchersHub session</DialogTitle>
          <DialogDescription>
            Your sign-in stays in ArchersHub. Only course data and connection
            status pass between tabs. Searching never enrolls you.
          </DialogDescription>
          {connection ? (
            <>
              <p>
                {connection.context
                  ? `${connection.context.campus} · ${connection.context.term}`
                  : "Demo Mode uses sample classes."}
              </p>
              <Button
                onClick={() => {
                  connection.disconnect();
                  setOpen(false);
                }}
              >
                Disconnect
              </Button>
            </>
          ) : (
            <>
              <ol className="list-decimal space-y-3 pl-5 text-sm">
                <li>
                  Show the bookmarks bar with Ctrl+Shift+B or ⌘+Shift+B. Drag
                  this link onto the bar once.
                  {bookmark && (
                    // biome-ignore lint/a11y/useValidAnchor: A bookmark must be a draggable link.
                    <a
                      className="my-2 block w-fit rounded-md bg-primary px-4 py-2 text-primary-foreground"
                      href="#bookmark"
                      ref={(node) => {
                        node?.setAttribute("href", bookmark);
                      }}
                      onClick={(e) => {
                        e.preventDefault();
                        toast.info("Drag this link to your bookmarks bar.");
                      }}
                    >
                      Connect to Schedoosh
                    </a>
                  )}
                </li>
                <li>
                  Sign in to{" "}
                  <a
                    className="underline"
                    href="https://archershub.dlsu.edu.ph"
                    target="_blank"
                    rel="noreferrer"
                  >
                    ArchersHub
                  </a>
                  , open Course Finder and select your campus and academic
                  session.
                </li>
                <li>
                  Click the saved bookmark. Search in the new Schedoosh tab and
                  keep Course Finder open. If blocked, allow popups for
                  ArchersHub and try again. After a reload or sign-out, run the
                  bookmark again.
                </li>
              </ol>
              <p className="text-sm">
                You can also add a custom course from the Add Course menu.
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  startDemo();
                  setOpen(false);
                  toast.success("Demo Mode activated!");
                }}
              >
                Try Demo Mode
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
