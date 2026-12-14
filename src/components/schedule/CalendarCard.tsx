"use client";

import { X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Class, Schedule } from "@/lib/definitions";
import {
  cn,
  formatProfessorName,
  formatTime,
  getCardColors,
  inferRoom,
} from "@/lib/utils";
import { useGlobalStore } from "@/stores/useGlobalStore";

interface CalendarCardProps {
  currClass: Class & ReturnType<typeof getCardColors>;
  cardHeight: number;
  top: number;
  hovered: number | false;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  isMobile?: boolean;
  sched: Schedule;
  isManual?: boolean;
  activeIndex?: number;
  cellSizePx: number;
}

interface CardDetails {
  content: string;
  className?: string;
}

const NO_DETAILS_BREAKPOINT = 50;
const SMALL_DETAILS_BREAKPOINT = 80;

const CalendarCard = ({
  currClass,
  cardHeight,
  top,
  sched,
  hovered,
  onMouseEnter,
  onMouseLeave,
  isMobile = false,
  isManual = false,
}: CalendarCardProps) => {
  const removeClass = useGlobalStore((state) => state.removeClass);
  const removeColor = useGlobalStore(
    (state) => state.removeManualScheduleColor
  );
  const handleRemoveClass = () => {
    removeClass(currClass.code);
    removeColor(currClass.course);
  };

  const isSmall = cardHeight <= SMALL_DETAILS_BREAKPOINT;
  const room = inferRoom(currClass, sched);

  const details: CardDetails[] = [
    {
      content: `${formatTime(sched.start)} - ${formatTime(sched.end)}`,
    },
    {
      content: `${isMobile ? currClass.section : ""} ${room === "TBA" ? "" : room}`,
    },
    {
      content: `${formatProfessorName(currClass.professor) || "TBA"}`,
      className: cn(isMobile && "line-clamp-2 text-wrap"),
    },
  ];

  return (
    <Card
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={cn(
        hovered === currClass.code &&
          `-translate-y-2 scale-105 shadow-[0_0px_10px_3px_rgba(0,0,0,0.3)]` +
            currClass.shadow,
        `absolute w-[95%] transition-all ${currClass.color} duration-200 ease-out`,
        "flex h-full cursor-default flex-col justify-center overflow-hidden",
        currClass.border
      )}
      style={{
        height: cardHeight,
        top,
      }}
    >
      <div
        className={cn(
          "px-3 py-2 font-bold text-xs tracking-tight",
          isMobile && "text-lg",
          isManual && "flex flex-row",
          isSmall && "py-1"
        )}
      >
        <div>{`${isMobile ? "" : `[${currClass.section}]`} ${
          currClass.course
        }`}</div>
        {isManual && (
          <button
            type="button"
            aria-label={`Remove ${currClass.course} ${currClass.section} from schedule`}
            className="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-background/20 focus-visible:outline"
            onClick={handleRemoveClass}
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      {cardHeight >= NO_DETAILS_BREAKPOINT && (
        <div
          className={cn(
            "flex h-full flex-col flex-wrap justify-center gap-x-[1000px] overflow-hidden rounded-t-md bg-background px-2 py-1.5 text-xs",
            currClass.secondaryColor,
            isSmall && !isMobile && "py-1"
          )}
        >
          <div />
          {details.map((detail, index) => {
            return (
              <div
                key={index}
                className={cn(
                  "w-full truncate font-medium text-xs",
                  detail.className
                )}
              >
                {detail.content}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};

export default CalendarCard;
