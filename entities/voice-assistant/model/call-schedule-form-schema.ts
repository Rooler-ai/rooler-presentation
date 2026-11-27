import { z } from "zod";

import type {
  CallScheduleCreate,
  CallScheduleTargetIn,
  CallScheduleType,
} from "@/shared/api/generated/models";

/**
 * The "Run" block shared by the single-call and batch forms (BAC-371): place
 * the call(s) now, or turn the form into a recurring `CallSchedule`. A
 * schedule stores entity references, not phones — the backend resolves the
 * number on every run — so a scheduled target is `{owner_type, owner_uuid}`
 * where the form knows the record and `{to_number}` only for typed numbers.
 */

export const runModeSchema = z.enum(["now", "daily", "weekly"]);
export type RunMode = z.infer<typeof runModeSchema>;

const HHMM = /^\d{2}:\d{2}$/;

export const callScheduleFieldsSchema = z.object({
  run_mode: runModeSchema.default("now"),
  /** 0 = Monday … 6 = Sunday (PTI convention); required for `weekly`. */
  days_of_week: z.array(z.number().int().min(0).max(6)).default([]),
  /** `HH:MM` local time in `timezone`. */
  run_at: z.string().default(""),
  /**
   * IANA zone, required for a schedule (checked in `refineCallScheduleFields`).
   * Never left to the backend: its default is the zone of the ONE selected
   * company, else UTC — so under several companies (or all) an empty zone
   * would silently run the cadence at UTC.
   */
  timezone: z.string().default(""),
  start_date: z.string().default(""),
  end_date: z.string().default(""),
});
export type CallScheduleFieldsValues = z.infer<typeof callScheduleFieldsSchema>;

/** Shared `superRefine` body — call from the host form's own refinement. */
export function refineCallScheduleFields(v: CallScheduleFieldsValues, ctx: z.RefinementCtx): void {
  if (v.run_mode === "now") return;
  if (!HHMM.test(v.run_at)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["run_at"], message: "Pick a time" });
  }
  if (!v.timezone.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["timezone"], message: "Pick a timezone" });
  }
  if (v.run_mode === "weekly" && v.days_of_week.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["days_of_week"],
      message: "Pick at least one day",
    });
  }
  if (v.start_date && v.end_date && v.end_date < v.start_date) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["end_date"],
      message: "End date must be after start date",
    });
  }
}

export function callScheduleFieldsDefaults(): CallScheduleFieldsValues {
  return {
    run_mode: "now",
    days_of_week: [],
    run_at: "09:00",
    timezone: browserTimezone(),
    start_date: "",
    end_date: "",
  };
}

export function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
}

export const isScheduled = (v: Pick<CallScheduleFieldsValues, "run_mode">) => v.run_mode !== "now";

/** The cadence part of `CallScheduleCreate` / `CallScheduleUpdate`. */
export function scheduleFieldsToPayload(
  v: CallScheduleFieldsValues,
): Pick<
  CallScheduleCreate,
  "schedule_type" | "days_of_week" | "run_at" | "timezone" | "start_date" | "end_date"
> {
  const schedule_type: CallScheduleType = v.run_mode === "weekly" ? "weekly" : "daily";
  return {
    schedule_type,
    days_of_week: schedule_type === "weekly" ? v.days_of_week : null,
    run_at: v.run_at,
    // Always explicit — see `timezone` in the schema.
    timezone: v.timezone,
    start_date: v.start_date || null,
    end_date: v.end_date || null,
  };
}

/** A schedule target: the record when we have one (phone resolved at run time), else the number. */
export function toScheduleTarget(t: {
  owner_type?: CallScheduleTargetIn["owner_type"];
  owner_uuid?: string | null;
  to_number?: string | null;
}): CallScheduleTargetIn {
  return t.owner_type && t.owner_uuid
    ? { owner_type: t.owner_type, owner_uuid: t.owner_uuid }
    : { to_number: t.to_number ?? null };
}

/** The API echoes `run_at` as `HH:MM:SS`; the form (and the write contract) use `HH:MM`. */
export function normalizeRunAt(value?: string | null): string {
  return (value ?? "").slice(0, 5);
}

/** `next_run_at` / `last_run_at` arrive as naive ISO strings that ARE UTC — pin the zone. */
export function scheduleInstantToDate(value?: string | null): Date | null {
  if (!value) return null;
  const d = new Date(/[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`);
  return isNaN(d.getTime()) ? null : d;
}

/** Monday-first weekday chips (0 = Monday, the PTI / CallSchedule convention). */
export const SCHEDULE_WEEKDAYS: { value: number; short: string }[] = [
  { value: 0, short: "Mon" },
  { value: 1, short: "Tue" },
  { value: 2, short: "Wed" },
  { value: 3, short: "Thu" },
  { value: 4, short: "Fri" },
  { value: 5, short: "Sat" },
  { value: 6, short: "Sun" },
];

/** "Mon, Thu · 09:00 America/Chicago" — the cadence in one line for tables and chips. */
export function formatCadence(s: {
  schedule_type: CallScheduleType;
  days_of_week?: number[] | null;
  run_at: string;
  timezone?: string | null;
}): string {
  const days =
    s.schedule_type === "weekly"
      ? (s.days_of_week ?? [])
          .map((d) => SCHEDULE_WEEKDAYS.find((w) => w.value === d)?.short ?? String(d))
          .join(", ")
      : "Daily";
  const tz = s.timezone ? ` ${shortTimezone(s.timezone)}` : "";
  return `${days} · ${normalizeRunAt(s.run_at)}${tz}`;
}

/** "America/Chicago" → "CDT"/"CST" for the current date; falls back to the zone name. */
export function shortTimezone(zone: string): string {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName");
    return part?.value ?? zone;
  } catch {
    return zone;
  }
}
