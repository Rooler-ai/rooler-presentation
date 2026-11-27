"use client";

import { cn } from "@/shared/lib/cn";

import { toggleWeekday } from "../model/settings";

/** 0 = Monday, the backend's numbering (`business_weekdays`). */
const WEEKDAYS = [
  { value: 0, short: "Mon", long: "Monday" },
  { value: 1, short: "Tue", long: "Tuesday" },
  { value: 2, short: "Wed", long: "Wednesday" },
  { value: 3, short: "Thu", long: "Thursday" },
  { value: 4, short: "Fri", long: "Friday" },
  { value: 5, short: "Sat", long: "Saturday" },
  { value: 6, short: "Sun", long: "Sunday" },
] as const;

/** Seven on/off day buttons (the PTI schedule's "Remind on" row look). */
export function WeekdayToggles({
  value,
  onChange,
  disabled,
  "aria-label": ariaLabel,
}: {
  value: number[];
  onChange: (days: number[]) => void;
  disabled?: boolean;
  "aria-label": string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-1">
      {WEEKDAYS.map((day) => {
        const active = value.includes(day.value);
        return (
          <button
            key={day.value}
            type="button"
            aria-pressed={active}
            aria-label={day.long}
            disabled={disabled}
            onClick={() => onChange(toggleWeekday(value, day.value))}
            className={cn(
              "min-w-12 cursor-pointer rounded-[11px] border px-3 py-1.5 text-sm/5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              active
                ? "border-primary bg-primary text-white"
                : "border-line bg-surface-card text-label hover:border-label-tertiary",
            )}
          >
            {day.short}
          </button>
        );
      })}
    </div>
  );
}
