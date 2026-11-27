"use client";

import { useState } from "react";
import { addDays, addMonths, differenceInCalendarDays, format, subDays, subMonths } from "date-fns";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { DateRange } from "react-day-picker";

import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { formatAnalyticsPeriodLabel } from "../hooks/use-analytics";
import { PERIOD_PRESETS, type PeriodPreset } from "../lib/period-presets";
import type { AnalyticsPeriod } from "../model/types";

export { defaultAnalyticsPeriod } from "../lib/period-presets";

/** Local midnight today — everything after it holds no data yet. */
const startOfToday = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

/**
 * One control for the whole dashboard period: `‹ [icon] range ›`, the
 * popover holding quick presets beside a two-month range calendar. Two
 * explicit clicks pick an arbitrary range — nothing snaps to whole weeks;
 * only the presets themselves are week/month-aligned by definition.
 */
export function AnalyticsPeriodPicker({
  value,
  onChange,
}: {
  value: AnalyticsPeriod;
  onChange: (period: AnalyticsPeriod) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>({ from: value.start, to: value.end });
  const [displayMonth, setDisplayMonth] = useState<Date>(value.start);
  // Click step within the current open session: 0 = anchor the start on the
  // next click; 1 = the next click completes the range. Bypasses
  // react-day-picker's auto-extend behaviour so a click never silently
  // mutates the existing range and closes the popover.
  const [step, setStep] = useState<0 | 1>(0);

  const today = startOfToday();
  const nextDisabled = value.end >= today;

  function apply(start: Date, end: Date) {
    const [a, b] = start <= end ? [start, end] : [end, start];
    onChange({ start: a, end: b });
    setOpen(false);
  }

  function handlePreset(preset: PeriodPreset) {
    const { start, end } = preset.range();
    setDisplayMonth(start);
    apply(start, end);
  }

  function handleDayClick(day: Date) {
    if (day > today) return;

    // First click of a new selection (popover just opened, preset just
    // applied, or the previous range was completed): anchor the start.
    if (step === 0 || !draft?.from) {
      setDraft({ from: day, to: undefined });
      setStep(1);
      return;
    }

    // Second click: complete the range, sorting if the user clicked an
    // earlier date second.
    const [a, b] = day < draft.from ? [day, draft.from] : [draft.from, day];
    apply(a, b);
    setStep(0);
  }

  function shiftPeriod(direction: -1 | 1) {
    const length = differenceInCalendarDays(value.end, value.start) + 1;
    const [start, end] =
      direction === -1
        ? [subDays(value.start, length), subDays(value.start, 1)]
        : [addDays(value.end, 1), addDays(value.end, length)];
    setDisplayMonth(start);
    apply(start, end);
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      // Reset the draft to the live range whenever the popover reopens.
      setDraft({ from: value.start, to: value.end });
      setDisplayMonth(value.start);
      setStep(0);
    }
    setOpen(next);
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={() => shiftPeriod(-1)}
        aria-label="Previous period"
      >
        <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
      </Button>

      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="h-8 gap-2 text-sm font-medium">
            <CalendarIcon className="h-4 w-4 text-label-tertiary" aria-hidden="true" />
            {formatAnalyticsPeriodLabel(value)}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <div className="flex flex-col sm:flex-row">
            <div className="flex shrink-0 flex-col gap-0.5 border-b border-line p-2 sm:border-r sm:border-b-0">
              {PERIOD_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handlePreset(preset)}
                  className="cursor-pointer rounded-md px-3 py-1.5 text-left text-sm whitespace-nowrap text-label transition-colors hover:bg-surface-secondary"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3 p-3">
              <div className="flex items-center justify-center gap-2">
                <Select
                  value={String(displayMonth.getMonth())}
                  onValueChange={(v) => {
                    const d = new Date(displayMonth);
                    d.setMonth(parseInt(v));
                    setDisplayMonth(d);
                  }}
                >
                  <SelectTrigger className="h-8 w-32 font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }, (_, i) => (
                      <SelectItem key={i} value={String(i)}>
                        {format(new Date(2000, i, 1), "MMMM")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={String(displayMonth.getFullYear())}
                  onValueChange={(v) => {
                    const d = new Date(displayMonth);
                    d.setFullYear(parseInt(v));
                    setDisplayMonth(d);
                  }}
                >
                  <SelectTrigger className="h-8 w-24 font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 11 }, (_, i) => {
                      const year = 2020 + i;
                      return (
                        <SelectItem key={year} value={String(year)}>
                          {year}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <Calendar
                mode="range"
                weekStartsOn={1}
                numberOfMonths={2}
                selected={draft}
                onSelect={() => {
                  /* handled in onDayClick */
                }}
                onDayClick={handleDayClick}
                // `displayMonth` names the RIGHT panel's month; the calendar
                // is fed the month before it so two-month mode shows
                // [previous, displayMonth] instead of [displayMonth, next] —
                // with `endMonth={today}`, a `displayMonth` at today's month
                // makes the "next" panel future and react-day-picker drops
                // it, leaving only one visible month.
                month={subMonths(displayMonth, 1)}
                onMonthChange={(month) => setDisplayMonth(addMonths(month, 1))}
                disabled={{ after: today }}
                endMonth={today}
                showOutsideDays={false}
                className="border-0 p-0"
              />
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        disabled={nextDisabled}
        onClick={() => shiftPeriod(1)}
        aria-label="Next period"
      >
        <ChevronRightIcon className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
