"use client";

import { Reorder, useDragControls } from "framer-motion";
import {
  ChevronDown,
  CircleOff,
  Ellipsis,
  GripVertical,
  Group,
  ListX,
  LoaderCircle,
  RefreshCcw,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useShallow } from "zustand/react/shallow";
import { fetchMultipleCourses } from "@/actions/course";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import Dropdown, { DropdownItem } from "@/components/wrappers/Dropdown";
import DialogWrapper from "@/components/wrappers/GenericDialog";
import useBetterMediaQuery from "@/hooks/useBetterMediaQuery";
import { Course } from "@/lib/definitions";
import { cn } from "@/lib/utils";
import { useGlobalStore } from "@/stores/useGlobalStore";
import type { TermControl } from "./AcademicTermSelect";

interface CourseItemProps {
  course: Course;
  index: number;
  activeCourse: number;
  setActiveCourse: (index: number) => void;
}

function CourseItem({
  course,
  index,
  activeCourse,
  setActiveCourse,
}: CourseItemProps) {
  const { courses, removeCourse, selectedRows } = useGlobalStore(
    useShallow((state) => ({
      courses: state.courses,
      removeCourse: state.removeCourse,
      selectedRows: state.selectedRows,
    }))
  );
  const handleDelete = (courseCode: string) => {
    if (activeCourse >= 0 && courses[activeCourse].courseCode === courseCode) {
      setActiveCourse(0);
    } else if (activeCourse > index) {
      setActiveCourse(activeCourse - 1);
    }

    removeCourse(courseCode);
  };

  const controls = useDragControls();

  return (
    <Reorder.Item
      key={course.courseCode}
      value={course}
      className="flex flex-row items-center gap-2"
      dragControls={controls}
      dragListener={false}
    >
      <GripVertical
        onPointerDown={(e) => controls.start(e)}
        className="shrink-0 cursor-grab touch-none text-muted-foreground"
      />
      <Button
        variant={
          courses[activeCourse]?.courseCode === course.courseCode
            ? "default"
            : "outline"
        }
        onClick={() => setActiveCourse(index)}
        className="h-auto min-h-10 w-full justify-between py-1"
      >
        <span className="min-w-0 truncate text-left">
          {course.courseCode}
          {course.termName && (
            <span className="block truncate font-normal text-[10px]">
              {course.termName}
            </span>
          )}
        </span>
        {selectedRows[course.courseCode] && (
          <Badge
            variant="secondary"
            className="size-5 justify-center rounded-sm p-1 font-bold font-mono"
          >
            {Object.keys(selectedRows[course.courseCode]).length}
          </Badge>
        )}
      </Button>
      <Button
        size="icon"
        className="group shrink-0 hover:bg-destructive/80"
        variant="outline"
        aria-label={`Remove ${course.courseCode}`}
        onClick={() => handleDelete(course.courseCode)}
      >
        <X className="size-4 group-hover:text-destructive-foreground" />
      </Button>
    </Reorder.Item>
  );
}

interface CourseListProps {
  term: TermControl;
  activeCourse: number;
  setActiveCourse: (index: number) => void;
}
export default function CourseList({
  term,
  activeCourse,
  setActiveCourse,
}: CourseListProps) {
  const {
    courses,
    setCourses,
    sessionCookie,
    isAuthenticated,
    setSessionModalOpen,
    resetSelectedRows,
    resetColumnFilters,
  } = useGlobalStore(
    useShallow((state) => ({
      courses: state.courses,
      setCourses: state.setCourses,
      removeCourse: state.removeCourse,
      sessionCookie: state.sessionCookie,
      isAuthenticated: state.isAuthenticated,
      setSessionModalOpen: state.setSessionModalOpen,
      resetSelectedRows: state.resetSelectedRows,
      resetColumnFilters: state.resetColumnFilters,
    }))
  );

  const [isFetching, setIsFetching] = useState(false);
  const [open, setOpen] = useState(false);

  const handleSwap = useCallback(
    (newCourses: Course[]) => {
      const selected = courses[activeCourse];
      if (selected) setActiveCourse(newCourses.indexOf(selected));
      setCourses(newCourses);
    },
    [courses, activeCourse, setActiveCourse, setCourses]
  );

  const handleUpdate = async () => {
    if (!isAuthenticated && !sessionCookie) {
      toast.error("You haven't connected ArchersHub yet!", {
        description:
          "Connect your ArchersHub session using the button at the top right.",
      });
      setSessionModalOpen(true);
      return;
    }

    if (term.error) {
      toast.error(term.error);
      if (term.authExpired) setSessionModalOpen(true);
      return;
    }
    setIsFetching(true);
    try {
      const { data, error, authExpired, cloudflareBlocked, termChanged } =
        await fetchMultipleCourses(
          courses.filter((course) => !course.isCustom),
          sessionCookie,
          term.options
        );

      const latest = useGlobalStore.getState();
      if (
        latest.sessionCookie !== sessionCookie ||
        latest.termId !== term.termId ||
        latest.courses !== courses
      ) {
        toast.info("The course list or session changed. Try again.");
        return;
      }
      if (termChanged) {
        term.reload();
        toast.error(error);
        return;
      }

      if (authExpired) {
        toast.error("ArchersHub Session Expired", {
          description:
            error || "Please reconnect your session cookie to update courses.",
          duration: 6000,
        });
        setSessionModalOpen(true);
        return;
      }

      if (cloudflareBlocked) {
        toast.error("ArchersHub Bot Protection Active", {
          description:
            "ArchersHub Cloudflare protection blocked direct scraping. You can activate Demo Mode or edit courses manually.",
          duration: 7000,
        });
        return;
      }

      if (!data || error) {
        toast.error(error || "Could not update courses.", {
          description: "Your existing courses are unchanged.",
        });
        return;
      }

      if (data.some((course) => course.classes.length === 0)) {
        toast.error("Oops... Some of the courses don't have any classes.", {
          description:
            "ArchersHub may be updating or some courses have no scheduled classes yet.",
        });
      } else {
        const updated = new Map(
          data.map((course) => [course.courseCode, course])
        );
        const nextCourses = courses.map(
          (course) => updated.get(course.courseCode) ?? course
        );
        const selectedRows = { ...latest.selectedRows };
        for (const course of courses) {
          const replacement = updated.get(course.courseCode);
          if (replacement && replacement.termId !== course.termId) {
            delete selectedRows[course.courseCode];
          }
        }
        useGlobalStore.setState({ courses: nextCourses, selectedRows });

        toast.success("Successfully updated all courses!", {
          description: "Your courses now display updated ArchersHub data.",
        });
      }
    } catch (_error) {
      toast.error("Something went wrong while fetching...", {
        description:
          "The server is facing some issues right now, try again in a bit.",
      });
    } finally {
      setIsFetching(false);
    }
  };

  const moveActive = (offset: number) => {
    const reordered = [...courses];
    const [selected] = reordered.splice(activeCourse, 1);
    reordered.splice(activeCourse + offset, 0, selected);
    handleSwap(reordered);
  };

  const courseSettingsItems: DropdownItem[] = [
    ...(activeCourse > 0
      ? [
          {
            name: `Move ${courses[activeCourse].courseCode} up`,
            onClick: () => moveActive(-1),
          },
        ]
      : []),
    ...(activeCourse >= 0 && activeCourse < courses.length - 1
      ? [
          {
            name: `Move ${courses[activeCourse].courseCode} down`,
            onClick: () => moveActive(1),
          },
        ]
      : []),
    {
      name: "Update Courses",
      onClick: handleUpdate,
      Icon: RefreshCcw,
    },
    {
      name: "Clear All Selected",
      onClick: resetSelectedRows,
      Icon: ListX,
    },
    {
      name: "Remove Courses",
      onClick: () => setOpen(true),
      Icon: Trash2,
    },
  ];

  const courseItems: DropdownItem[] =
    courses?.map((course) => ({
      name: course.termName
        ? `${course.courseCode} · ${course.termName}`
        : course.courseCode,
      onClick: () => {
        setActiveCourse(
          courses.findIndex((c) => c.courseCode === course.courseCode)
        );
      },
    })) ?? [];

  const handleReset = () => {
    setCourses([]);
    setActiveCourse(-1);
    resetSelectedRows();
    resetColumnFilters();
  };

  const isMobile = useBetterMediaQuery("(max-width: 720px)");

  return (
    <Card className={cn(!isMobile && "flex min-h-0 shrink grow flex-col")}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 min-[721px]:p-6 min-[721px]:pb-4">
        <CardTitle>Course List</CardTitle>
        <Dropdown items={courseSettingsItems} align="start" className="w-52">
          <Button
            aria-label="Course actions"
            size="icon"
            variant="outline"
            disabled={isFetching}
          >
            {isFetching ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Ellipsis className="size-4" />
            )}
          </Button>
        </Dropdown>
      </CardHeader>
      {isMobile ? (
        <CardContent className="p-4 pt-0 pb-0">
          <Dropdown
            items={[
              {
                name: "Group Courses",
                Icon: Group,
                onClick: () => setActiveCourse(-1),
              },
              ...courseItems,
            ]}
            align="start"
            className="dropdown-content-width-full"
          >
            <Button
              className={cn(
                "mb-4 w-full justify-between",
                !courses.length && "text-muted-foreground"
              )}
              variant={
                courses.length && activeCourse === -1 ? "default" : "outline"
              }
              disabled={!courses.length}
            >
              {courses[activeCourse]?.courseCode ??
                (courses.length ? "Group Courses" : "No courses yet")}{" "}
              <ChevronDown className="size-4" />
            </Button>
          </Dropdown>
        </CardContent>
      ) : (
        <ScrollArea className="min-h-0 grow">
          <CardContent>
            <Button
              className="mb-4 w-full"
              variant={activeCourse === -1 ? "default" : "outline"}
              onClick={() => setActiveCourse(-1)}
            >
              <Group className="mr-2 size-4" /> Group Courses
            </Button>
            {courses.length !== 0 ? (
              <Reorder.Group
                className="row flex flex-col gap-2"
                axis="y"
                values={courses}
                onReorder={handleSwap}
              >
                {courses.map((course, i) => (
                  <CourseItem
                    key={course.courseCode}
                    activeCourse={activeCourse}
                    course={course}
                    index={i}
                    setActiveCourse={setActiveCourse}
                  />
                ))}
              </Reorder.Group>
            ) : (
              <div className="mt-6 flex size-full flex-col items-center justify-center gap-2 text-muted-foreground text-sm">
                <CircleOff />
                None added yet.
              </div>
            )}
          </CardContent>
        </ScrollArea>
      )}
      <DialogWrapper
        onSubmit={() => handleReset()}
        setOpen={setOpen}
        open={open}
        title="Remove All Courses"
        submitText="Remove all courses"
        description="Are you sure you want to remove all courses? This action cannot be reversed."
        submitVariant="destructive"
      />
    </Card>
  );
}
