/**
 * The "confirm it" step of a coverage filled in from FMCSA (guide 07). The
 * schema lives in `@/shared/schemas` (insurance-coverage-form.schema.ts).
 */
import type { InsurancePolicyConfirm } from "@/shared/api/generated/models";
import type { InsuranceCoverageConfirmFormValues } from "@/shared/schemas";

const orNull = (value: string): string | null => (value.trim() === "" ? null : value.trim());
const moneyOrNull = (value: string): string | null => orNull(value.replace(/,/g, ""));

/**
 * What the confirm form reads of a coverage: the full `InsurancePolicyRead`
 * (Coverages tab) or, until the coverages load, the liability panel's
 * `coverage_prefill.coverage` ref (no claims email / deductible / notes).
 */
export interface ConfirmableCoverage {
  uuid: string;
  kind: string;
  claims_email?: string | null;
  deductible?: string | null;
  insurer_name?: string | null;
  policy_number?: string | null;
  effective_from?: string | null;
  notes?: string | null;
}

/** The confirm form prefilled — the FMCSA-filled notes too (they carry the filed amount). */
export const coverageToConfirmForm = (
  coverage: ConfirmableCoverage,
): InsuranceCoverageConfirmFormValues => ({
  claims_email: coverage.claims_email ?? "",
  deductible: coverage.deductible ?? "",
  insurer_name: coverage.insurer_name ?? "",
  policy_number: coverage.policy_number ?? "",
  effective_from: coverage.effective_from ?? "",
  notes: coverage.notes ?? "",
});

/**
 * Only what the person filled in or corrected — an empty field is left out
 * (not sent as `null`), so confirming never wipes what FMCSA filled in. An
 * empty body confirms the coverage as it is.
 */
export const confirmFormToRequest = (
  values: InsuranceCoverageConfirmFormValues,
  coverage: ConfirmableCoverage,
): InsurancePolicyConfirm => {
  const body: InsurancePolicyConfirm = {};
  const changed = (value: string | null, current: string | null | undefined) =>
    value !== null && value !== (current ?? null);

  const claimsEmail = orNull(values.claims_email);
  if (changed(claimsEmail, coverage.claims_email)) body.claims_email = claimsEmail;
  const deductible = moneyOrNull(values.deductible);
  if (changed(deductible, coverage.deductible)) body.deductible = deductible;
  const insurer = orNull(values.insurer_name);
  if (changed(insurer, coverage.insurer_name)) body.insurer_name = insurer;
  const policyNumber = orNull(values.policy_number);
  if (changed(policyNumber, coverage.policy_number)) body.policy_number = policyNumber;
  const from = orNull(values.effective_from);
  if (changed(from, coverage.effective_from)) body.effective_from = from;
  const notes = orNull(values.notes);
  if (changed(notes, coverage.notes)) body.notes = notes;
  return body;
};
