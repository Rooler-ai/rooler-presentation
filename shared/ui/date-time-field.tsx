"use client";

import { cn } from "@/shared/lib/cn";

import { TimePicker } from "./components/time-picker";
import { DateField } from "./date-field";

export interface DateTimeFieldProps {
  /** `YYYY-MM-DDTHH:MM` (empty string = unset). */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * shadcn date + time pair yielding one `YYYY-MM-DDTHH:MM` value — the canon
 * replacement for a native `<input type="datetime-local">`. Picking a date
 * with no time yet defaults it to 00:00; deselecting the date clears the
 * whole value (a time without a date is meaningless, so the time picker is
 * disabled until a date is set).
 */
export function DateTimeField({ value, onChange, disabled, className }: DateTimeFieldProps) {
  const date = value.slice(0, 10);
  const time = value.slice(11, 16);

  return (
    <div className={cn("flex gap-2", className)}>
      <DateField
        value={date}
        onChange={(nextDate) => onChange(nextDate ? `${nextDate}T${time || "00:00"}` : "")}
        disabled={disabled}
        className="min-w-0 flex-1"
      />
      <TimePicker
        value={time || null}
        onChange={(nextTime) => {
          if (date) onChange(`${date}T${nextTime}`);
        }}
        disabled={disabled || !date}
        className="w-[132px] shrink-0"
      />
    </div>
  );
}
