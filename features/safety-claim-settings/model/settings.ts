import { apiFieldInLoc, apiFieldNamedIn, readApiFieldErrors } from "@/shared/lib/api-field-errors";
import type { ClaimSettingsRead, ClaimSettingsUpdate } from "@/shared/api/generated/models";
import type { SafetyClaimSettingsFormValues } from "@/shared/schemas";

type Values = SafetyClaimSettingsFormValues;

/** A read → the form. */
export const claimSettingsToFormValues = (settings: ClaimSettingsRead): Values => ({
  faultDecisionDueDays: settings.fault_decision_due_days,
  sharedFaultSharePercent: settings.shared_fault_share_percent,
});

/** The PUT body: only the fields that differ from the read. `{}` = nothing to save. */
export const claimFormValuesToBody = (
  values: Values,
  settings: ClaimSettingsRead,
): ClaimSettingsUpdate => {
  const loaded = claimSettingsToFormValues(settings);
  const body: ClaimSettingsUpdate = {};
  if (values.faultDecisionDueDays !== loaded.faultDecisionDueDays) {
    body.fault_decision_due_days = values.faultDecisionDueDays;
  }
  if (values.sharedFaultSharePercent !== loaded.sharedFaultSharePercent) {
    body.shared_fault_share_percent = values.sharedFaultSharePercent;
  }
  return body;
};

/** Backend field → the form's field (a 422's `loc`). */
const FIELD_FOR_API: Record<string, keyof Values> = {
  fault_decision_due_days: "faultDecisionDueDays",
  shared_fault_share_percent: "sharedFaultSharePercent",
};

export type ClaimSettingsFieldError = { field: keyof Values | null; message: string };

/**
 * A failed save's 422 as field messages: FastAPI's `detail: [{loc, msg}]` lands
 * on its field, a string `detail` on the field it names or the form
 * (`field: null`). `null` = not a 422.
 */
export const readClaimSettingsFieldErrors = (error: unknown): ClaimSettingsFieldError[] | null =>
  readApiFieldErrors<ClaimSettingsFieldError>(error, {
    text: (detail) => ({ field: apiFieldNamedIn(detail, FIELD_FOR_API), message: detail }),
    issue: (loc, message) => ({ field: apiFieldInLoc(loc, FIELD_FOR_API), message }),
  });
