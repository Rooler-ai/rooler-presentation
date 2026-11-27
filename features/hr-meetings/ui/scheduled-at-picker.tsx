"use client";

import { DateTimePicker } from "@/shared/ui/datetime-picker";

export interface ScheduledAtPickerProps {
  /** Combined `datetime-local` string (`yyyy-MM-ddTHH:mm`), or "" when unset. */
  value: string;
  onChange: (value: string) => void;
  /** Trigger text while empty. */
  placeholder?: string;
  /** Styles the trigger button (e.g. the dialogs' 50px float-label frame). */
  className?: string;
}

/** Split a `yyyy-MM-ddTHH:mm` string into its date and `HH:mm` time halves. */
function split(value: string): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  const [date = "", time = ""] = value.split("T");
  return { date, time: time.slice(0, 5) };
}

/** Local `yyyy-MM-dd` for today — the fallback date when a time is set first. */
function todayDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Bridges the meeting forms' single `scheduled_at` value to the project's shared
 * {@link DateTimePicker}, which takes separate date + time props. Keeps the form
 * contract (one `datetime-local` string) while using the same calendar/time UI
 * as the rest of the app. Picking a date defaults the time to 09:00.
 */
export function ScheduledAtPicker({
  value,
  onChange,
  placeholder = "Select date & time",
  className,
}: ScheduledAtPickerProps) {
  const { date, time } = split(value);

  return (
    <DateTimePicker
      date={date || null}
      time={time || null}
      placeholder={placeholder}
      className={className}
      onDateChange={(d) => onChange(`${d}T${time || "09:00"}`)}
      onTimeChange={(t) => onChange(`${date || todayDate()}T${t}`)}
    />
  );
}
