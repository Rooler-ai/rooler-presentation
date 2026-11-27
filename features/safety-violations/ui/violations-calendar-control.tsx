"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconChevronLeft, IconChevronRight } from "@/shared/ui/icons";

import {
  CALENDAR_UNIT_LABELS,
  calendarLabel,
  canStepForward,
  stepCalendar,
  type CalendarUnit,
  type ViolationCalendar,
} from "../lib/violation-calendar";

const arrowClass =
  "flex size-5 cursor-pointer items-center justify-center rounded-sm text-label outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-label";

/**
 * The header calendar (Figma 6012:85464): one 36px control — ‹ "2026 May" ›
 * (the event calendar's period pill) beside a grey Month / Year cell. ‹ › step
 * a month or a year and stop at today's.
 */
export function ViolationsCalendarControl({
  calendar,
  onChange,
  today,
}: {
  calendar: ViolationCalendar;
  onChange: (calendar: ViolationCalendar) => void;
  today: Date;
}) {
  const unitWord = calendar.unit === "year" ? "year" : "month";
  return (
    <div className="flex h-9 items-center overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-2 px-3">
        <button
          type="button"
          aria-label={`Previous ${unitWord}`}
          onClick={() => onChange(stepCalendar(calendar, -1))}
          className={arrowClass}
        >
          <IconChevronLeft className="size-5" aria-hidden />
        </button>
        <span
          aria-live="polite"
          className="min-w-[88px] text-center text-sm/[22px] font-medium whitespace-nowrap text-label"
        >
          {calendarLabel(calendar)}
        </span>
        <button
          type="button"
          aria-label={`Next ${unitWord}`}
          disabled={!canStepForward(calendar, today)}
          onClick={() => onChange(stepCalendar(calendar, 1))}
          className={arrowClass}
        >
          <IconChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <Select
        value={calendar.unit}
        onValueChange={(unit) => onChange({ ...calendar, unit: unit as CalendarUnit })}
      >
        <SelectTrigger
          aria-label="Step by"
          // The frame's grey cell: no chevron, no border of its own but the one
          // that parts it from the period.
          className="h-full w-auto cursor-pointer rounded-none border-0 border-l border-line bg-surface-card px-3 text-sm/[22px] font-medium text-label shadow-none focus-visible:ring-0 [&>svg]:hidden"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {(Object.keys(CALENDAR_UNIT_LABELS) as CalendarUnit[]).map((unit) => (
            <SelectItem key={unit} value={unit}>
              {CALENDAR_UNIT_LABELS[unit]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
