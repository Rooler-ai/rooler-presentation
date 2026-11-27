"use client";

import { cn } from "@/shared/lib/cn";
import { DateField } from "@/shared/ui";
import { TimePicker } from "@/shared/ui/components/time-picker";

/**
 * A date + time on the crash's wall clock (`YYYY-MM-DDTHH:MM`), labelled with
 * the zone ("CST") so nobody reads it as their own. Unlike the shared
 * `DateTimeField` it takes `min` / `max` days, so days before the crash and
 * after today can't be picked (FRONTEND-322 #7). A new date keeps the time
 * already there.
 */
export function CrashZonedDateTimeField({
  value,
  onChange,
  zoneLabel,
  min,
  max,
  disabled,
  invalid,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  zoneLabel: string;
  /** `yyyy-mm-dd`, inclusive. */
  min?: string;
  max?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}) {
  const date = value.slice(0, 10);
  const time = value.slice(11, 16);
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <DateField
        value={date}
        onChange={(nextDate) => onChange(nextDate ? `${nextDate}T${time || "00:00"}` : "")}
        min={min}
        max={max}
        disabled={disabled}
        aria-invalid={invalid}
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
      {zoneLabel ? (
        <span className="shrink-0 text-[13px] font-medium text-label-secondary">{zoneLabel}</span>
      ) : null}
    </div>
  );
}
