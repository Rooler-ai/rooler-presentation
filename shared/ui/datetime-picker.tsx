"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Clock } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Calendar } from "@/shared/ui/components/calendar";
import { Label } from "@/shared/ui/components/label";
import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { TimePicker } from "@/shared/ui/components/time-picker";

export interface DateTimePanelProps {
  /** `YYYY-MM-DD`, or empty/null when unset. */
  date?: string | null;
  /** 24-hour `HH:MM`, or empty/null when unset. */
  time?: string | null;
  onDateChange?: (date: string) => void;
  /** Omit to render a date-only panel (no time section at all). */
  onTimeChange?: (time: string) => void;
  /** Days before this `YYYY-MM-DD` are unpickable (e.g. end >= start date). */
  minDate?: string | null;
  /** Display only — `time`/`onTimeChange` stay 24-hour `"HH:MM"` either way. */
  hourCycle?: 12 | 24;
  className?: string;
}

/**
 * `12:00` / `12:00 PM` for display. An unset time reads as "Set time", never a
 * phantom `12:00` — a required time field must not look filled while validation
 * still fails on it.
 */
function formatTimeDisplay(time: string | null | undefined, hourCycle: 12 | 24): string {
  if (!time) return "Set time";
  const parts = time.split(":");
  if (parts.length === 2 && parts[0] && parts[1]) {
    const hours = parseInt(parts[0]);
    const minutes = parts[1];
    if (hourCycle === 24) return `${hours.toString().padStart(2, "0")}:${minutes}`;
    const displayHour = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
    return `${displayHour.toString().padStart(2, "0")}:${minutes} ${hours >= 12 ? "PM" : "AM"}`;
  }
  return time;
}

/**
 * Calendar over an "Enter time" row in one panel — the app's canonical way to
 * pick a date and a time together. Both live in the SAME surface deliberately:
 * they are two halves of one instant, and a dispatcher setting an arrival
 * should not have to reopen anything to finish stating it.
 *
 * Content only, no trigger, so it can sit inside whatever the screen already
 * uses to open it: {@link DateTimePicker}'s button, or the load-details edit
 * cell that shows the date and time halves side by side.
 */
export function DateTimePanel({
  date,
  time,
  onDateChange,
  onTimeChange,
  minDate,
  hourCycle = 12,
  className,
}: DateTimePanelProps) {
  const [timeOpen, setTimeOpen] = useState(false);
  const selectedDate = date ? new Date(date + "T00:00:00") : undefined;

  return (
    <div className={cn("flex flex-col", className)}>
      <Calendar
        mode="single"
        className="p-2"
        selected={selectedDate}
        defaultMonth={selectedDate}
        disabled={minDate ? { before: new Date(minDate + "T00:00:00") } : undefined}
        /* Month and year are dropdowns, not just arrows. A date this panel is
           opened on is often one nobody typed — auto-dispatch reads it off the
           rate confirmation, and a misread can land the load in 2009. Stepping
           back to today from there is ~200 arrow clicks; picking the year is
           one. The arrows stay for the ±1 month case.

           Range matches the app's other dropdown calendars (`date-field`,
           `compliance-date-field`, the live-board appointment cell) so a date
           reads the same wherever it is edited. `minDate` deliberately does NOT
           narrow it: it already disables the days themselves, and clamping the
           dropdown too would hide the very year a bad value is sitting in. */
        captionLayout="dropdown"
        startMonth={new Date(2000, 0)}
        endMonth={new Date(2100, 11)}
        onSelect={(next) => {
          if (next && onDateChange) onDateChange(format(next, "yyyy-MM-dd"));
        }}
        autoFocus
      />
      {onTimeChange ? (
        <div className="flex items-center gap-3 border-t p-3">
          <Label className="text-xs">Enter time</Label>
          <div className="relative grow">
            <Popover open={timeOpen} onOpenChange={setTimeOpen} modal>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="h-9 w-full justify-start px-3 text-left font-normal"
                >
                  <Clock className="mr-2 h-4 w-4" />
                  {formatTimeDisplay(time, hourCycle)}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-auto p-0"
                align="start"
                onInteractOutside={(e) => {
                  /* The hour/minute columns live in a popover nested inside the
                     panel's own; a click that lands on either surface must not
                     close this one, or picking the minute after the hour would
                     be impossible. */
                  const target = e.target as HTMLElement;
                  if (target.closest('[role="dialog"]')) e.preventDefault();
                  else setTimeOpen(false);
                }}
              >
                <TimePicker inline value={time} onChange={onTimeChange} hourCycle={hourCycle} />
              </PopoverContent>
            </Popover>
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface DateTimePickerProps {
  date?: string | null;
  time?: string | null;
  onDateChange?: (date: string) => void;
  onTimeChange?: (time: string) => void;
  placeholder?: string;
  label?: string;
  /** Days before this `YYYY-MM-DD` are unpickable (e.g. end >= start date). */
  minDate?: string | null;
  /** Extra classes for the trigger button (e.g. compact sizing). */
  className?: string;
  /**
   * Display only — `time`/`onTimeChange` stay 24-hour `"HH:MM"` either way.
   * `24` drops the AM/PM column, matching the load detail edit stops.
   */
  hourCycle?: 12 | 24;
}

export function DateTimePicker({
  date,
  time,
  onDateChange,
  onTimeChange,
  placeholder = "Not scheduled",
  label,
  minDate,
  className,
  hourCycle = 12,
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);

  const formatDisplay = () => {
    if (!date) return placeholder;
    const parsed = new Date(date + "T00:00:00");
    const dateLabel = Number.isNaN(parsed.getTime()) ? date : format(parsed, "MMM d, yyyy");
    return time ? `${dateLabel} ${formatTimeDisplay(time, hourCycle)}` : dateLabel;
  };

  return (
    <div className="w-full">
      {label && <Label className="text-sm font-medium mb-2 block">{label}</Label>}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn("w-full justify-start text-left font-normal", className)}
          >
            <Clock className="mr-2 h-4 w-4 shrink-0" />
            <span className="truncate">{formatDisplay()}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <DateTimePanel
            date={date}
            time={time}
            onDateChange={onDateChange}
            onTimeChange={onTimeChange}
            minDate={minDate}
            hourCycle={hourCycle}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
