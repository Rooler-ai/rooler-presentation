"use client";

import { useState } from "react";
import { addDays, addMonths, differenceInCalendarDays, endOfMonth, startOfMonth } from "date-fns";
import type { DateRange } from "react-day-picker";

import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { IconCalendar } from "@/shared/ui/icons";

import {
  clampScheduleRange,
  defaultScheduleRange,
  formatScheduleRange,
  parseDateKey,
} from "../lib/schedule";
import { MAX_SCHEDULE_RANGE_DAYS, type ScheduleRange } from "../model/schedule";

interface Preset {
  label: string;
  range: () => ScheduleRange;
}

const today = () => new Date();

const PRESETS: Preset[] = [
  { label: "Default (last week → next 30 days)", range: () => defaultScheduleRange(today()) },
  { label: "Next 7 days", range: () => clampScheduleRange(today(), addDays(today(), 6)) },
  { label: "Next 30 days", range: () => clampScheduleRange(today(), addDays(today(), 29)) },
  {
    label: "This month",
    range: () => clampScheduleRange(startOfMonth(today()), endOfMonth(today())),
  },
  {
    label: "Next month",
    range: () => {
      const next = addMonths(today(), 1);
      return clampScheduleRange(startOfMonth(next), endOfMonth(next));
    },
  },
];

/**
 * The schedule window: presets beside a two-month range calendar. The first click
 * anchors the start, the second completes the range; days more than 92 days from
 * the anchor are disabled (the backend's ceiling).
 */
export function ScheduleRangePicker({
  value,
  onChange,
}: {
  value: ScheduleRange;
  onChange: (range: ScheduleRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [month, setMonth] = useState<Date>(() => parseDateKey(value.from) ?? today());

  const from = parseDateKey(value.from) ?? undefined;
  const to = parseDateKey(value.to) ?? undefined;
  const selected: DateRange | undefined = anchor ? { from: anchor, to: undefined } : { from, to };

  const apply = (range: ScheduleRange) => {
    onChange(range);
    setAnchor(null);
    setOpen(false);
  };

  const handleDayClick = (day: Date) => {
    if (!anchor) {
      setAnchor(day);
      return;
    }
    apply(clampScheduleRange(anchor, day));
  };

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setAnchor(null);
      setMonth(from ?? today());
    }
    setOpen(next);
  };

  const outOfReach = (day: Date) =>
    anchor !== null &&
    Math.abs(differenceInCalendarDays(day, anchor)) > MAX_SCHEDULE_RANGE_DAYS - 1;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="h-9 gap-2 rounded-[10px] text-sm font-medium shadow-none"
        >
          <IconCalendar className="size-4 text-label-tertiary" aria-hidden />
          {formatScheduleRange(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end">
        <div className="flex flex-col sm:flex-row">
          <div className="flex shrink-0 flex-col gap-0.5 border-b border-line p-2 sm:border-r sm:border-b-0">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => apply(preset.range())}
                className="cursor-pointer rounded-md px-3 py-1.5 text-left text-sm whitespace-nowrap text-label transition-colors hover:bg-surface-secondary"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 p-3">
            <Calendar
              mode="range"
              weekStartsOn={1}
              numberOfMonths={2}
              selected={selected}
              onSelect={() => {
                /* handled in onDayClick */
              }}
              onDayClick={handleDayClick}
              month={month}
              onMonthChange={setMonth}
              disabled={outOfReach}
              showOutsideDays={false}
              className="border-0 p-0"
            />
            <p className="text-xs leading-[18px] text-label-tertiary">
              {anchor
                ? "Pick the last day."
                : `Pick the first and last day — up to ${MAX_SCHEDULE_RANGE_DAYS} days.`}
            </p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
