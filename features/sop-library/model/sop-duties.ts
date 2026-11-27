import { z } from "zod";

import type { SopDuty, SopDutyCadence, SopDutyWrite } from "@/entities/sop";

/** How often a duty opens a task (`cadence`, backend handoff 25), in the backend's order. */
export const SOP_DUTY_CADENCES = ["daily", "weekly", "monthly", "quarterly", "yearly"] as const;

export const SOP_DUTY_CADENCE_LABELS: Record<SopDutyCadence, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

export const toSopDutyCadence = (value: unknown): SopDutyCadence | null =>
  typeof value === "string" && (SOP_DUTY_CADENCES as readonly string[]).includes(value)
    ? (value as SopDutyCadence)
    : null;

/** `weekday`: 0 = Monday … 6 = Sunday. */
export const SOP_DUTY_WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const SOP_DUTY_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** `day_of_month` runs 1–28, so every month has it. */
export const SOP_DUTY_DAY_MAX = 28;
/** `due_days`: 0 (the same day) to 365. */
export const SOP_DUTY_DUE_DAYS_MAX = 365;

/** Which schedule fields a cadence takes. */
export const sopDutyTakesWeekday = (cadence: SopDutyCadence): boolean => cadence === "weekly";
export const sopDutyTakesDayOfMonth = (cadence: SopDutyCadence): boolean =>
  cadence === "monthly" || cadence === "quarterly" || cadence === "yearly";
export const sopDutyTakesMonth = (cadence: SopDutyCadence): boolean =>
  cadence === "quarterly" || cadence === "yearly";

/** One task per company the department serves, or one for the organization (`per_company`). */
export const SOP_DUTY_SCOPES = ["company", "organization"] as const;
export type SopDutyScope = (typeof SOP_DUTY_SCOPES)[number];

export const SOP_DUTY_SCOPE_LABELS: Record<SopDutyScope, string> = {
  company: "One task per company the department serves",
  organization: "One organization task",
};

const DIGITS = /^\d+$/;
const inRange = (value: string, min: number, max: number) =>
  DIGITS.test(value) && Number(value) >= min && Number(value) <= max;

/**
 * The add / edit dialog. Selects and the days box hold strings; the schedule
 * fields a cadence doesn't take are kept as typed but never sent
 * (`sopDutyFormToWrite`).
 */
export const sopDutyFormSchema = z
  .object({
    title: z.string().trim().min(1, "Say what is to be done.").max(255, "Up to 255 characters."),
    description: z.string(),
    cadence: z.enum(SOP_DUTY_CADENCES),
    weekday: z.string(),
    day_of_month: z.string(),
    month: z.string(),
    due_days: z.string(),
    scope: z.enum(SOP_DUTY_SCOPES),
  })
  .superRefine((values, ctx) => {
    if (sopDutyTakesWeekday(values.cadence) && !inRange(values.weekday, 0, 6)) {
      ctx.addIssue({ code: "custom", path: ["weekday"], message: "Pick a day of the week." });
    }
    if (
      sopDutyTakesDayOfMonth(values.cadence) &&
      !inRange(values.day_of_month, 1, SOP_DUTY_DAY_MAX)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["day_of_month"],
        message: `Pick a day from 1 to ${SOP_DUTY_DAY_MAX}.`,
      });
    }
    if (values.cadence === "quarterly" && !inRange(values.month, 1, 3)) {
      ctx.addIssue({
        code: "custom",
        path: ["month"],
        message: "Pick the month of the quarter.",
      });
    }
    if (values.cadence === "yearly" && !inRange(values.month, 1, 12)) {
      ctx.addIssue({ code: "custom", path: ["month"], message: "Pick a month." });
    }
    if (!inRange(values.due_days, 0, SOP_DUTY_DUE_DAYS_MAX)) {
      ctx.addIssue({
        code: "custom",
        path: ["due_days"],
        message: `Enter 0 to ${SOP_DUTY_DUE_DAYS_MAX} days.`,
      });
    }
  });

export type SopDutyFormValues = z.infer<typeof sopDutyFormSchema>;

const asText = (value: number | null | undefined, fallback: string) =>
  typeof value === "number" && Number.isInteger(value) ? String(value) : fallback;

/** The dialog for a duty as read, or for a new one (weekly on Monday, due the same day, per company). */
export function sopDutyToForm(duty?: SopDuty | null): SopDutyFormValues {
  return {
    title: duty?.title ?? "",
    description: duty?.description ?? "",
    cadence: toSopDutyCadence(duty?.cadence) ?? "weekly",
    weekday: asText(duty?.weekday, "0"),
    day_of_month: asText(duty?.day_of_month, "1"),
    month: asText(duty?.month, "1"),
    due_days: asText(duty?.due_days, "0"),
    scope: duty && !duty.per_company ? "organization" : "company",
  };
}

/**
 * A row of the `PUT …/duties` list from the dialog: only the schedule fields
 * its cadence takes, the others `null`; `uuid` keeps an existing duty.
 */
export function sopDutyFormToWrite(values: SopDutyFormValues, uuid?: string | null): SopDutyWrite {
  const { cadence } = values;
  const description = values.description.trim();
  return {
    ...(uuid ? { uuid } : {}),
    title: values.title.trim(),
    description: description || null,
    cadence,
    weekday: sopDutyTakesWeekday(cadence) ? Number(values.weekday) : null,
    day_of_month: sopDutyTakesDayOfMonth(cadence) ? Number(values.day_of_month) : null,
    month: sopDutyTakesMonth(cadence) ? Number(values.month) : null,
    due_days: Number(values.due_days),
    per_company: values.scope === "company",
  };
}

/** A duty as read, sent back unchanged (with its `uuid`) when another row of the list changes. */
export function sopDutyReadToWrite(duty: SopDuty): SopDutyWrite {
  const cadence = toSopDutyCadence(duty.cadence) ?? "daily";
  return {
    uuid: duty.uuid,
    title: duty.title,
    description: duty.description ?? null,
    cadence,
    weekday: sopDutyTakesWeekday(cadence) ? (duty.weekday ?? null) : null,
    day_of_month: sopDutyTakesDayOfMonth(cadence) ? (duty.day_of_month ?? null) : null,
    month: sopDutyTakesMonth(cadence) ? (duty.month ?? null) : null,
    due_days: duty.due_days,
    per_company: duty.per_company,
  };
}

/** The whole list with one row replaced (`index`) or added at the end (`index` = null). */
export function sopDutiesWithRow(
  duties: readonly SopDuty[],
  row: SopDutyWrite,
  index: number | null,
): SopDutyWrite[] {
  const rows = duties.map(sopDutyReadToWrite);
  if (index === null || index < 0 || index >= rows.length) return [...rows, row];
  return rows.map((current, at) => (at === index ? row : current));
}

/** The whole list without one duty. */
export const sopDutiesWithout = (duties: readonly SopDuty[], uuid: string): SopDutyWrite[] =>
  duties.filter((duty) => duty.uuid !== uuid).map(sopDutyReadToWrite);

/**
 * The whole list in a new order (uuids, as the drag hands them back). An
 * unknown uuid is skipped and a duty the order leaves out keeps its place at
 * the end — a reorder never removes a duty.
 */
export function sopDutiesInOrder(
  duties: readonly SopDuty[],
  orderedUuids: readonly string[],
): SopDutyWrite[] {
  const byUuid = new Map(duties.map((duty) => [duty.uuid, duty]));
  const ordered = orderedUuids.flatMap((uuid) => {
    const duty = byUuid.get(uuid);
    byUuid.delete(uuid);
    return duty ? [duty] : [];
  });
  return [...ordered, ...byUuid.values()].map(sopDutyReadToWrite);
}

/** "Due the same day" / "Due in 1 day" / "Due in 5 days". */
export const sopDutyDueText = (dueDays: number): string =>
  dueDays <= 0 ? "Due the same day" : `Due in ${dueDays} ${dueDays === 1 ? "day" : "days"}`;
