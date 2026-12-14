"use client";

import { useState } from "react";
import { CourseDataTable } from "@/components/course-table/CourseDataTable";
import { columns } from "@/components/course-table/CourseTableColumns";
import { Card, CardContent } from "@/components/ui/card";
import { useGlobalStore } from "@/stores/useGlobalStore";
import { AcademicTermSelect, useAcademicTerm } from "./AcademicTermSelect";
import CourseGrid from "./CourseGrid";
import CourseInput from "./CourseInput";
import CourseList from "./CourseList";

const CourseTab = () => {
  const term = useAcademicTerm();
  const courses = useGlobalStore((state) => state.courses);

  const [activeCourse, setActiveCourse] = useState<number>(0);

  return (
    <div className="flex min-h-0 w-full grow flex-col gap-4 self-stretch overflow-auto px-6 py-8 lg:flex-row lg:px-16">
      <div className="flex w-full flex-col gap-4 xl:min-w-72 xl:max-w-72">
        <Card>
          <CardContent className="space-y-4 pt-6">
            <AcademicTermSelect term={term} />
            <CourseInput term={term} setActiveCourse={setActiveCourse} />
          </CardContent>
        </Card>
        <CourseList
          term={term}
          activeCourse={activeCourse}
          setActiveCourse={setActiveCourse}
        />
      </div>
      {!!courses.length && activeCourse !== -1 ? (
        <CourseDataTable
          columns={columns}
          data={courses[activeCourse].classes}
          lastFetched={courses[activeCourse].lastFetched}
          activeCourse={courses[activeCourse].courseCode}
          isCustom={courses[activeCourse].isCustom}
        />
      ) : (
        <CourseGrid />
      )}
    </div>
  );
};

export default CourseTab;
