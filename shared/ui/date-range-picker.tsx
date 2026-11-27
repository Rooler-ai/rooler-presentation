"use client";

import { useState } from "react";
import {
  differenceInCalendarDays,
  endOfMonth,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
} from "date-fns";
import type { DateRange } from "react-day-picker";

import { cn } from "@/shared/lib/cn";
import { formatDate, toIsoDate } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { IconCalendar } from "@/shared/ui/icons";

/** A range of whole days, both ends counted. */
export interface DateRangeValue {
  start: Date;
  end: Date;
}

/** A named window in the picker's side list, worked out when it is clicked. */
export interface DateRangePreset {
  label: string;
  range: () => DateRangeValue;
}

/** The windows a report is usually read over, anchored to today. */
export const DATE_RANGE_PRESETS: readonly DateRangePreset[] = [
  { label: "Last 7 days", range: () => ({ start: subDays(new Date(), 6), end: new Date() }) },
  { label: "Last 30 days", range: () => ({ start: subDays(new Date(), 29), end: new Date() }) },
  {
    label: "This month",
    range: () => ({ start: startOfMonth(new Date()), end: endOfMonth(new Date()) }),
  },
  {
    label: "Last month",
    range: () => {
      const month = subMonths(new Date(), 1);
      return { start: startOfMonth(month), end: endOfMonth(month) };
    },
  },
  { label: "This year", range: () => ({ start: startOfYear(new Date()), end: new Date() }) },
];

const daysIn = (range: DateRangeValue): number =>
  differenceInCalendarDays(range.end, range.start) + 1;

/** "Oct 24, 2026 – Nov 23, 2026", in the app's date format. */
export const formatDateRange = (range: DateRangeValue): string =>
  `${formatDate(toIsoDate(range.start))} – ${formatDate(toIsoDate(range.end))}`;

export interface DateRangePickerProps {
  value: DateRangeValue;
  onChange: (range: DateRangeValue) => void;
  /** The side list of named windows. Pass `[]` for a calendar alone. */
  presets?: readonly DateRangePreset[];
  /** The longest range allowed, in days: farther days are greyed out and longer presets left out. */
  maxDays?: number;
  /** Which edge of the trigger the popover lines up with. */
  align?: "start" | "center" | "end";
  ariaLabel?: string;
  className?: string;
}

/**
 * A from–to date range behind one control: the trigger reads the range, the
 * popover holds named windows beside a two-month calendar. Two clicks pick a
 * range — the first anchors a day, the second completes it, in either order;
 * a preset applies at once.
 *
 * For a range of any two days (a report's period). A whole week is
 * `WeekRangePicker`; a date range inside a filter is the filter panel's own
 * editor.
 */
export function DateRangePicker({
  value,
  onChange,
  presets = DATE_RANGE_PRESETS,
  maxDays,
  align = "start",
  ariaLabel = "Date range",
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  // The first day clicked in this opening; `null` = the next click starts a range.
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [month, setMonth] = useState<Date>(value.start);

  // While a range is being picked only its first day is marked, so the old
  // range does not read as the new one.
  const selected: DateRange = anchor
    ? { from: anchor, to: undefined }
    : { from: value.start, to: value.end };

  const apply = (first: Date, second: Date) => {
    onChange(first <= second ? { start: first, end: second } : { start: second, end: first });
    setAnchor(null);
    setOpen(false);
  };

  const handleDayClick = (day: Date) => {
    if (!anchor) {
      setAnchor(day);
      return;
    }
    apply(anchor, day);
  };

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setAnchor(null);
      setMonth(value.start);
    }
    setOpen(next);
  };

  const outOfReach = (day: Date) =>
    maxDays != null &&
    anchor !== null &&
    Math.abs(differenceInCalendarDays(day, anchor)) > maxDays - 1;

  const offered =
    maxDays == null ? presets : presets.filter((preset) => daysIn(preset.range()) <= maxDays);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          aria-label={`${ariaLabel}: ${formatDateRange(value)}`}
          className={cn(
            "h-9 gap-2 rounded-[10px] text-sm font-medium whitespace-nowrap shadow-none",
            className,
          )}
        >
          <IconCalendar className="size-4 text-label-tertiary" aria-hidden />
          {formatDateRange(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align={align}>
        <div className="flex flex-col sm:flex-row">
          {offered.length > 0 ? (
            <div className="flex shrink-0 flex-col gap-0.5 border-b border-line p-2 sm:border-r sm:border-b-0">
              {offered.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    const range = preset.range();
                    apply(range.start, range.end);
                  }}
                  className="cursor-pointer rounded-md px-3 py-1.5 text-left text-sm whitespace-nowrap text-label transition-colors hover:bg-surface-secondary"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          ) : null}
          <div className="flex flex-col gap-2 p-3">
            <Calendar
              mode="range"
              weekStartsOn={1}
              numberOfMonths={2}
              selected={selected}
              onSelect={() => {
                /* handled in onDayClick: two clicks must mean two clicks */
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
                : maxDays != null
                  ? `Pick the first and last day — up to ${maxDays} days.`
                  : "Pick the first and last day."}
            </p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
