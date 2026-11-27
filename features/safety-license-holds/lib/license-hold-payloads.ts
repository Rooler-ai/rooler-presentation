import type {
  ConvictionNoticePaper,
  DisqualificationClear,
  DisqualificationConfirm,
  DisqualificationRelease,
  LicenseActionReport,
  Reinstated,
} from "@/shared/api/generated/models";
import type {
  CdlDisqualificationClearFormValues,
  CdlDisqualificationConfirmFormValues,
  CdlDisqualificationReleaseFormValues,
  ConvictionNoticePaperFormValues,
  LicenseActionFormValues,
  LicenseHoldReinstatedFormValues,
} from "@/shared/schemas";

/**
 * Form values → request bodies. A blank optional field is left out (the
 * backend applies its default: today, the day told…), never sent as `""`.
 */

const blankToUndefined = (value: string): string | undefined => {
  const text = value.trim();
  return text === "" ? undefined : text;
};

const omitUndefined = <T extends object>(body: T): T =>
  Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined)) as T;

/** `mvr_checks` goes only with an MVR (the four boxes the backend wants all ticked). */
export const toReinstatedBody = (values: LicenseHoldReinstatedFormValues): Reinstated =>
  omitUndefined({
    reinstated_on: values.reinstated_on,
    proof: values.proof,
    proof_state: values.proof_state.trim().toUpperCase(),
    proof_file_uuid: values.proof_file_uuid.trim(),
    mvr_checks: values.proof === "mvr" ? { ...values.mvr_checks } : undefined,
  });

export const toPaperNoticeBody = (values: ConvictionNoticePaperFormValues): ConvictionNoticePaper =>
  omitUndefined({
    signed_file_uuid: values.signed_file_uuid.trim(),
    signed_on: blankToUndefined(values.signed_on),
    signed_name: blankToUndefined(values.signed_name),
    home_state_told: values.home_state_told === "" ? undefined : values.home_state_told === "yes",
    home_state_told_on:
      values.home_state_told === "yes" ? blankToUndefined(values.home_state_told_on) : undefined,
  });

/** The license action body; the driver goes in the path, not the body. */
export const toLicenseActionBody = (values: LicenseActionFormValues): LicenseActionReport =>
  omitUndefined({
    action: values.action,
    state: blankToUndefined(values.state)?.toUpperCase(),
    told_on: blankToUndefined(values.told_on),
    from_on: blankToUndefined(values.from_on),
    to_on: blankToUndefined(values.to_on),
    note: blankToUndefined(values.note),
    evidence_file_uuid: blankToUndefined(values.evidence_file_uuid),
  });

/**
 * Confirm (a likely row) and record (a driver's new row) send the same body.
 * "For life" sends `lifetime: true` and no `to_on`; `no_reinstatement` goes
 * only with it (the record form is the one that offers it).
 */
export const toDisqualificationDecisionBody = (
  values: CdlDisqualificationConfirmFormValues,
): DisqualificationConfirm =>
  omitUndefined({
    confirmed_by: values.confirmed_by,
    from_on: values.from_on,
    to_on: values.lifetime ? undefined : values.to_on,
    lifetime: values.lifetime ? true : undefined,
    no_reinstatement: values.lifetime && values.no_reinstatement ? true : undefined,
    state: blankToUndefined(values.state)?.toUpperCase(),
    evidence_file_uuid: blankToUndefined(values.evidence_file_uuid),
  });

export const toClearBody = (values: CdlDisqualificationClearFormValues): DisqualificationClear => ({
  reason: values.reason.trim(),
});

export const toReleaseHoldBody = (
  values: CdlDisqualificationReleaseFormValues,
): DisqualificationRelease => ({
  reason: values.reason.trim(),
});
