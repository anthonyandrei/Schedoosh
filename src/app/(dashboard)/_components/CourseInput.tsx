"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChevronDown,
  Import,
  ListPlus,
  LoaderCircle,
  Sparkles,
  SquarePen,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { useShallow } from "zustand/react/shallow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import Dropdown, { DropdownItem } from "@/components/wrappers/Dropdown";
import { useFinder } from "@/lib/archershub/connection";
import type { Course } from "@/lib/definitions";
import { formatProfessorName, formatTime } from "@/lib/utils";
import { useGlobalStore } from "@/stores/useGlobalStore";
import type { TermControl } from "./AcademicTermSelect";

const formSchema = z.object({
  courseCode: z
    .string()
    .trim()
    .min(3, "Course code must be at least 3 characters!")
    .max(12, "Course code must be at most 12 characters!"),
});

interface CourseInputProps {
  term: TermControl;
  setActiveCourse: (index: number) => void;
}

const CourseInput = ({ term, setActiveCourse }: CourseInputProps) => {
  const { connection } = term;
  const { setSessionModalOpen, addCourse, courses } = useGlobalStore(
    useShallow((state) => ({
      setSessionModalOpen: state.setSessionModalOpen,
      addCourse: state.addCourse,
      courses: state.courses,
    }))
  );
  const isDemoMode = !!connection && !connection.context;
  const [review, setReview] = useState<{
    course: Course;
    source: typeof connection;
    list: Course[];
  }>();
  function add(course: Course) {
    setActiveCourse(courses.length);
    addCourse(course);
    form.reset();
    setReview(undefined);
    toast.success(`Course ${course.courseCode} added`);
  }
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      courseCode: "",
    },
  });

  const handleFetch = async (courseCode: string) => {
    if (!connection) {
      toast.error("You haven't connected ArchersHub yet.", {
        description:
          "Connect your ArchersHub session using the button on the top right or below.",
      });
      setSessionModalOpen(true);
      return;
    }

    if (term.outdated) {
      toast.error("Update existing courses to the selected term first.");
      return;
    }
    if (courses.some((course) => course.courseCode === courseCode)) {
      toast.error("Duplicate Course Code Detected", {
        description:
          "You've already added that course. To update it, click the course list settings button.",
      });
      return;
    }

    const course = await connection.lookup(courseCode);
    if (
      useFinder.getState().connection !== connection ||
      useGlobalStore.getState().courses !== courses
    )
      return toast.info("The course list or connection changed. Try again.");
    if (isDemoMode) add(course);
    else setReview({ course, source: connection, list: courses });
  };
  const addArchersHubCourse = async (values: z.infer<typeof formSchema>) => {
    if (isFetching) return;
    setIsFetching(true);
    try {
      await handleFetch(values.courseCode.toUpperCase());
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Course search failed."
      );
    } finally {
      setIsFetching(false);
    }
  };

  const addCustomCourse = (values: z.infer<typeof formSchema>) => {
    const code = values.courseCode.toUpperCase();
    if (courses.some((course) => course.courseCode === code)) {
      toast.error("Duplicate Course Code Detected", {
        description:
          "You've already added that course. To update it, click the course settings button.",
      });
      return;
    }

    addCourse({
      courseCode: code,
      classes: [],
      lastFetched: new Date(),
      isCustom: true,
    });
    form.reset();
  };

  const dropdownItems: DropdownItem[] = [
    {
      name: "Add from ArchersHub",
      Icon: Import,
      onClick: () => form.handleSubmit(addArchersHubCourse)(),
    },
    {
      name: "Add as Custom Course",
      onClick: () => form.handleSubmit(addCustomCourse)(),
      Icon: SquarePen,
    },
  ];

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(addArchersHubCourse)}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="courseCode"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <FormLabel>Course Code</FormLabel>
                {isDemoMode && (
                  <Badge
                    variant="secondary"
                    className="gap-1 border-warning/30 bg-warning/10 px-1.5 py-0 font-medium text-[10px] text-warning"
                  >
                    <Sparkles className="size-2.5 text-warning" /> Demo Mode
                  </Badge>
                )}
              </div>
              <FormControl>
                <Input placeholder="CCPROG1" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Dropdown items={dropdownItems} className="dropdown-content-width-full">
          <Button
            size="sm"
            variant="default"
            className="w-full"
            disabled={isFetching}
          >
            {isFetching ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <>
                <ListPlus className="mr-2 size-4" />
                Add Course
                <ChevronDown className="ml-2 size-4" />
              </>
            )}
          </Button>
        </Dropdown>
      </form>
      <Dialog
        open={
          !!review && review.source === connection && review.list === courses
        }
        onOpenChange={(open) => {
          if (!open) setReview(undefined);
        }}
      >
        <DialogContent>
          <DialogTitle>Review {review?.course.courseCode}</DialogTitle>
          <DialogDescription>
            Adding sections to your planner does not enroll you.
          </DialogDescription>
          <div className="max-h-[55vh] space-y-3 overflow-y-auto text-sm">
            {review?.course.classes.map((c) => (
              <article key={c.code} className="border-b pb-2">
                <strong>
                  {c.section} · {c.variant}
                </strong>
                <p>
                  {formatProfessorName(c.professor) || "Instructor unassigned"}{" "}
                  · {c.type} · {c.units ?? "?"} units · {c.enrolled}/
                  {c.enrollCap} enrolled
                </p>
                {c.schedules.length
                  ? c.schedules.map((m) => (
                      <p key={`${m.day}-${m.start}-${m.end}`}>
                        {m.day} {formatTime(m.start)}–{formatTime(m.end)} ·{" "}
                        {m.room || "Room unassigned"}
                      </p>
                    ))
                  : "Schedule unassigned"}
                <p>{c.remarks}</p>
              </article>
            ))}
          </div>
          <Button
            onClick={() => {
              if (
                review &&
                review.source === useFinder.getState().connection &&
                review.list === useGlobalStore.getState().courses
              )
                add(review.course);
            }}
          >
            Add to planner
          </Button>
        </DialogContent>
      </Dialog>
    </Form>
  );
};

export default CourseInput;
