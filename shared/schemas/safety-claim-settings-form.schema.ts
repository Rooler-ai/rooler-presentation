import { z } from "zod";

/** `fault_decision_due_days` bounds and default (handoff safety 11 "Settings"). */
export const CLAIM_FAULT_DECISION_MIN_DAYS = 1;
export const CLAIM_FAULT_DECISION_MAX_DAYS = 365;
export const CLAIM_FAULT_DECISION_DEFAULT_DAYS = 30;

/** `shared_fault_share_percent` bounds and default (handoff safety 11 "Settings"). */
export const CLAIM_SHARED_FAULT_MIN_PERCENT = 1;
export const CLAIM_SHARED_FAULT_MAX_PERCENT = 99;
export const CLAIM_SHARED_FAULT_DEFAULT_PERCENT = 50;

const daysMessage = `Enter a whole number from ${CLAIM_FAULT_DECISION_MIN_DAYS} to ${CLAIM_FAULT_DECISION_MAX_DAYS}.`;
const percentMessage = `Enter a whole number from ${CLAIM_SHARED_FAULT_MIN_PERCENT} to ${CLAIM_SHARED_FAULT_MAX_PERCENT}.`;

/**
 * Administration › Safety › Claims (`GET/PUT /settings/safety/claims`). A
 * number left empty holds `NaN` (the settings number input's "empty"), which
 * `z.number` rejects.
 */
export const safetyClaimSettingsFormSchema = z.object({
  /** `fault_decision_due_days` — a file still "Not decided" this long after the incident is flagged. */
  faultDecisionDueDays: z
    .number({ error: daysMessage })
    .int(daysMessage)
    .min(CLAIM_FAULT_DECISION_MIN_DAYS, daysMessage)
    .max(CLAIM_FAULT_DECISION_MAX_DAYS, daysMessage),
  /** `shared_fault_share_percent` — the driver's part of a shared fault proposed by default. */
  sharedFaultSharePercent: z
    .number({ error: percentMessage })
    .int(percentMessage)
    .min(CLAIM_SHARED_FAULT_MIN_PERCENT, percentMessage)
    .max(CLAIM_SHARED_FAULT_MAX_PERCENT, percentMessage),
});

export type SafetyClaimSettingsFormValues = z.infer<typeof safetyClaimSettingsFormSchema>;
