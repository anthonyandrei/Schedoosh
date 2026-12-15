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
import { fetchCourse } from "@/actions/course";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  const {
    sessionCookie,
    isAuthenticated,
    setSessionModalOpen,
    addCourse,
    courses,
  } = useGlobalStore(
    useShallow((state) => ({
      sessionCookie: state.sessionCookie,
      isAuthenticated: state.isAuthenticated,
      setSessionModalOpen: state.setSessionModalOpen,
      addCourse: state.addCourse,
      courses: state.courses,
    }))
  );
  const isDemoMode =
    isAuthenticated &&
    (sessionCookie === "MOCK_SESSION" || sessionCookie === "DEMO");

  const [isFetching, setIsFetching] = useState<boolean>(false);
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      courseCode: "",
    },
  });

  const handleFetch = async (courseCode: string) => {
    if (!isAuthenticated && !sessionCookie) {
      toast.error("You haven't connected ArchersHub yet.", {
        description:
          "Connect your ArchersHub session using the button on the top right or below.",
      });
      setSessionModalOpen(true);
      return;
    }

    if (term.error) {
      toast.error(term.error);
      if (term.authExpired) setSessionModalOpen(true);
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

    try {
      const { data, error, authExpired, cloudflareBlocked, termChanged } =
        await fetchCourse(courseCode, sessionCookie, term.options);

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
            error ||
            "Please reconnect your session cookie or activate Demo Mode to fetch courses.",
          duration: 6000,
        });
        setSessionModalOpen(true);
        return;
      }

      if (cloudflareBlocked) {
        toast.error("ArchersHub Bot Protection Active", {
          description:
            "ArchersHub Cloudflare protection blocked direct scraping. You can activate Demo Mode or add courses manually.",
          duration: 7000,
          action: {
            label: "Try Demo Mode",
            onClick: () => {
              useGlobalStore.getState().setSessionCookie("MOCK_SESSION", true);
              toast.success("Demo Mode Activated!");
            },
          },
        });
        return;
      }

      if (!data || error) {
        toast.error(error || "Something went wrong while fetching...", {
          description:
            "Please check the course code, try Demo Mode, or add as a custom course.",
        });
        return;
      }

      const { newCourse, isCached } = data;

      if (newCourse.classes.length === 0) {
        toast.warning("No classes found...", {
          description:
            "No classes were found for that course, maybe no classes have been scheduled yet on ArchersHub.",
        });
        return;
      }

      if (isCached) {
        toast.info(
          isDemoMode
            ? `Loaded simulated ${courseCode} from cache`
            : `Loaded ${courseCode} from cache`,
          {
            description: "Course was added using recent cache.",
          }
        );
      } else {
        toast.success(
          isDemoMode
            ? `Simulated course ${courseCode} added (Demo Mode)`
            : `Course ${courseCode} added successfully from ArchersHub!`
        );
      }

      setActiveCourse(courses.length);
      addCourse(newCourse);
      form.reset();
    } catch (error) {
      if (error instanceof Error) {
        if (
          error.message.includes("unexpected response") ||
          error.message.includes("429")
        ) {
          toast.warning("Slow down!", {
            description:
              "You're making too many requests too quickly. Please wait a bit before adding more.",
          });
        } else if (error.message.includes("fetch failed")) {
          toast.error("Something went wrong while fetching...", {
            description:
              "ArchersHub or the server may be facing issues right now, try again in a bit.",
          });
        } else {
          toast.error("Something unexpected happened...", {
            description: error.message || "An unexpected error occurred.",
          });
        }
      }
    }
  };

  const addArchersHubCourse = async (values: z.infer<typeof formSchema>) => {
    setIsFetching(true);
    try {
      await handleFetch(values.courseCode.toUpperCase());
    } catch (_error) {
      toast.error("Something went wrong while fetching...", {
        description:
          "The server is facing some issues right now, try again in a bit.",
      });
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
    </Form>
  );
};

export default CourseInput;
