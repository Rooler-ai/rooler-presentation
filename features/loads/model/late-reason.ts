import { z } from "zod";

import type { WaypointLateReasonUpdate } from "@/shared/api/generated/models";

/**
 * Why an arrived stop was late (`PATCH /waypoints/{uuid}/late-reason`, handoff
 * docs/guides/tasks/handoff/scores-frontend-handoff.md "Late reason"). Shipper,
 * breakdown and dispatch take the stop out of the driver's on-time rate; driver,
 * other or no reason leave it counting against the driver.
 */
export const LATE_REASONS = ["driver", "shipper", "breakdown", "dispatch", "other"] as const;
export type LateReason = (typeof LATE_REASONS)[number];

export const LATE_REASON_LABELS: Record<LateReason, string> = {
  driver: "Driver",
  shipper: "Shipper or receiver",
  breakdown: "Breakdown",
  dispatch: "Dispatch",
  other: "Other",
};

/** The reasons that remove the stop from the driver's on-time rate. */
const EXCUSED: ReadonlySet<LateReason> = new Set(["shipper", "breakdown", "dispatch"]);

export const isLateReason = (value: unknown): value is LateReason =>
  LATE_REASONS.includes(value as LateReason);

/** `null` (no reason) counts against the driver, as do driver and other. */
export const countsAgainstDriver = (reason: LateReason | null): boolean =>
  reason === null || !EXCUSED.has(reason);

/** One line on what the reason does to the driver's on-time rate. */
export const lateReasonEffect = (reason: LateReason | null): string =>
  countsAgainstDriver(reason)
    ? "Counts against the driver's on-time rate."
    : "Not counted in the driver's on-time rate.";

/** The form's "no reason" choice — Radix radios can't hold `null`. */
export const NO_LATE_REASON = "none" as const;

export const LATE_REASON_NOTE_MAX = 500;

export const lateReasonFormSchema = z.object({
  reason: z.enum([NO_LATE_REASON, ...LATE_REASONS]),
  note: z
    .string()
    .max(LATE_REASON_NOTE_MAX, `Keep the note to ${LATE_REASON_NOTE_MAX} characters.`),
});

export type LateReasonFormValues = z.infer<typeof lateReasonFormSchema>;

export const lateReasonToFormValues = (
  reason: string | null | undefined,
  note: string | null | undefined,
): LateReasonFormValues => ({
  reason: isLateReason(reason) ? reason : NO_LATE_REASON,
  note: isLateReason(reason) ? (note ?? "") : "",
});

/** The form → the PATCH body: "no reason" clears it (and its note, as the backend does). */
export const lateReasonFormToUpdate = (values: LateReasonFormValues): WaypointLateReasonUpdate => {
  if (values.reason === NO_LATE_REASON) return { reason: null, note: null };
  const note = values.note.trim();
  return { reason: values.reason, note: note ? note : null };
};
