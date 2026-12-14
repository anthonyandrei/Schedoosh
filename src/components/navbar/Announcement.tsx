"use client";

import { Megaphone } from "lucide-react";
import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import StepsDialog from "@/components/wrappers/StepsDialog";
import { useGlobalStore } from "@/stores/useGlobalStore";
import ResponsiveButton from "../wrappers/ResponsiveButton";

export default function Announcement() {
  const [open, setOpen] = useState(false);
  const {
    hasSeenAnnouncement,
    setHasSeenAnnouncement,
    _hasHydrated: hasHydrated,
  } = useGlobalStore(
    useShallow((state) => ({
      hasSeenAnnouncement: state.hasSeenAnnouncement,
      setHasSeenAnnouncement: state.setHasSeenAnnouncement,
      _hasHydrated: state._hasHydrated,
    }))
  );

  const title = "The ArchersHub Migration Update!";
  const patchDate = "December 2026";
  const description =
    "Connect from Course Finder without sharing your sign-in.";

  const updates = [
    {
      title: "Save the bookmark",
      description:
        "Open Connect ArchersHub and drag Connect to Schedoosh to your bookmarks bar.",
    },
    {
      title: "Search in the new tab",
      description:
        "Choose your campus and term in Course Finder, then click the bookmark. Keep Course Finder open while you review sections in the new planner tab.",
    },
    {
      title: "Plan offline",
      description:
        "Your saved schedules stay on this device. You can still enter classes manually or try Demo Mode.",
    },
  ];

  useEffect(() => {
    if (hasHydrated && hasSeenAnnouncement !== patchDate) {
      setOpen(true);
      setHasSeenAnnouncement(patchDate);
    }
  }, [hasHydrated, hasSeenAnnouncement, setHasSeenAnnouncement, patchDate]);

  return (
    <StepsDialog
      open={open}
      onOpenChange={setOpen}
      steps={updates}
      title={title}
      description={description}
      triggerIcon={Megaphone}
    >
      <ResponsiveButton icon={Megaphone}>
        <span className="text-sm">Announcements</span>
      </ResponsiveButton>
    </StepsDialog>
  );
}
