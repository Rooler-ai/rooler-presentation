/**
 * Policy and coverage forms ⇄ API bodies (handoff 17 §1). The schemas live in
 * `@/shared/schemas` (insurance-policy-form.schema.ts).
 */
import type {
  CoverageIn,
  CoverageRead,
  CoverageUpdate,
  PolicyCreate,
  PolicyRead,
  PolicyUpdate,
} from "@/shared/api/generated/models";
import {
  INSURANCE_COVERAGE_KINDS,
  INSURANCE_COVERAGE_UNSET,
  type InsurancePolicyCoverageFormValues,
  type InsurancePolicyCreateFormValues,
  type InsurancePolicyEditFormValues,
} from "@/shared/schemas";

import { isLiabilityKind } from "./policies";

type CoverageValues = InsurancePolicyCoverageFormValues;

const orNull = (value: string): string | null => (value.trim() === "" ? null : value.trim());
const unsetOrNull = <T extends string>(value: string): T | null =>
  value === "" || value === INSURANCE_COVERAGE_UNSET ? null : (value as T);
const moneyOrNull = (value: string): string | null => orNull(value.replace(/,/g, ""));
/** "1000000.00" → "1000000": what a person would type. */
const moneyToForm = (value: unknown): string =>
  value === null || value === undefined ? "" : String(value).replace(/\.0+$/, "");

type LimitValues = Record<string, unknown>;

const firstSet = (limits: LimitValues, ...keys: string[]): string | undefined =>
  keys.find((key) => limits[key] != null);
const combinedKey = (limits: LimitValues) => firstSet(limits, "combined_single_limit", "limit");
const occurrenceKey = (limits: LimitValues) => firstSet(limits, "each_occurrence", "each_accident");

/** How the form presents a row's limits: combined first, then per occurrence, then split. */
const limitStyleOf = (limits: LimitValues): CoverageValues["limit_style"] => {
  if (combinedKey(limits)) return "combined_single_limit";
  if (occurrenceKey(limits)) return "each_occurrence";
  return limits.bodily_injury_per_accident != null || limits.property_damage != null
    ? "split"
    : "combined_single_limit";
};

/** The keys a person sees (so edits) in the form for this row; the rest are kept on a change. */
const limitKeysInForm = (limits: LimitValues, kind: string): string[] => {
  const style = limitStyleOf(limits);
  if (style === "split") {
    return isLiabilityKind(kind) ? ["bodily_injury_per_accident", "property_damage"] : [];
  }
  const key = style === "each_occurrence" ? occurrenceKey(limits) : combinedKey(limits);
  return key ? [key] : [];
};

export const emptyPolicyCoverageForm = (): CoverageValues => ({
  kind: "auto_liability",
  limit_style: "combined_single_limit",
  limit: "",
  bodily_injury: "",
  property_damage: "",
  deductible: "",
  claims_email: "",
  schedule_type: INSURANCE_COVERAGE_UNSET,
  covers_units: INSURANCE_COVERAGE_UNSET,
  active: true,
  notes: "",
});

export const policyCoverageToForm = (coverage: CoverageRead): CoverageValues => {
  const limits = (coverage.limits ?? {}) as LimitValues;
  const kind = INSURANCE_COVERAGE_KINDS.find((k) => k === coverage.kind) ?? "other";
  const occurrence = limits.each_occurrence ?? limits.each_accident;
  const combined = limits.combined_single_limit ?? limits.limit;
  const limitStyle = limitStyleOf(limits);
  return {
    uuid: coverage.uuid,
    kind,
    limit_style: limitStyle,
    limit: moneyToForm(limitStyle === "each_occurrence" ? occurrence : combined),
    bodily_injury: moneyToForm(limits.bodily_injury_per_accident),
    property_damage: moneyToForm(limits.property_damage),
    deductible: moneyToForm(coverage.deductible),
    claims_email: coverage.claims_email ?? "",
    schedule_type:
      coverage.schedule_type === "listed" || coverage.schedule_type === "all_owned"
        ? coverage.schedule_type
        : INSURANCE_COVERAGE_UNSET,
    covers_units:
      coverage.covers_units === "trucks" ||
      coverage.covers_units === "trailers" ||
      coverage.covers_units === "both"
        ? coverage.covers_units
        : INSURANCE_COVERAGE_UNSET,
    active: coverage.active,
    notes: coverage.notes ?? "",
  };
};

/**
 * The limits the form states, on top of whatever else the row carries: only
 * the keys the form was showing (`existingKind` decides which) are replaced.
 */
export const coverageFormLimits = (
  values: CoverageValues,
  existing?: CoverageRead["limits"],
  existingKind: string = values.kind,
): Record<string, string> => {
  const inForm = limitKeysInForm((existing ?? {}) as LimitValues, existingKind);
  const kept = Object.fromEntries(
    Object.entries(existing ?? {}).flatMap(([key, value]) =>
      inForm.includes(key) || value == null ? [] : [[key, String(value)]],
    ),
  ) as Record<string, string>;
  const limit = moneyOrNull(values.limit);
  if (!isLiabilityKind(values.kind)) return limit ? { ...kept, limit } : kept;
  if (values.limit_style === "split") {
    const injury = moneyOrNull(values.bodily_injury);
    const damage = moneyOrNull(values.property_damage);
    return injury && damage
      ? { ...kept, bodily_injury_per_accident: injury, property_damage: damage }
      : kept;
  }
  return limit ? { ...kept, [values.limit_style]: limit } : kept;
};

const coverageCommon = (values: CoverageValues) => ({
  deductible: moneyOrNull(values.deductible),
  claims_email: orNull(values.claims_email),
  schedule_type: unsetOrNull<"listed" | "all_owned">(values.schedule_type),
  covers_units: unsetOrNull<"trucks" | "trailers" | "both">(values.covers_units),
  active: values.active,
  notes: orNull(values.notes),
});

export const coverageFormToCreate = (values: CoverageValues): CoverageIn => ({
  kind: values.kind as CoverageIn["kind"],
  limits: coverageFormLimits(values),
  ...coverageCommon(values),
});

const sameAmount = (a: string, b: string): boolean =>
  moneyToForm(moneyOrNull(a)) === moneyToForm(moneyOrNull(b));

const limitFieldsUnchanged = (values: CoverageValues, coverage: CoverageRead): boolean => {
  const saved = policyCoverageToForm(coverage);
  return (
    values.limit_style === saved.limit_style &&
    sameAmount(values.limit, saved.limit) &&
    sameAmount(values.bodily_injury, saved.bodily_injury) &&
    sameAmount(values.property_damage, saved.property_damage)
  );
};

/**
 * `limits` replaces the row's, so it always goes out whole, and exactly as
 * saved when the limit fields weren't touched: the form shows one way of
 * stating the limit, and a row can hold several.
 */
export const coverageFormToUpdate = (
  values: CoverageValues,
  coverage: CoverageRead,
): CoverageUpdate => ({
  kind: values.kind as CoverageIn["kind"],
  limits: limitFieldsUnchanged(values, coverage)
    ? (coverage.limits ?? {})
    : coverageFormLimits(values, coverage.limits, coverage.kind),
  ...coverageCommon(values),
});

export const emptyPolicyCreateForm = (): InsurancePolicyCreateFormValues => ({
  company_uuid: "",
  insurer_vendor_uuid: "",
  agent_vendor_uuid: "",
  insurer_name: "",
  naic_number: "",
  policy_number: "",
  effective_on: "",
  expires_on: "",
  basis: INSURANCE_COVERAGE_UNSET,
  newly_acquired_days: "",
  newly_acquired_confirmed: false,
  new_unit_block: false,
  notice_contact_uuid: INSURANCE_COVERAGE_UNSET,
  notes: "",
  coverages: [],
});

/**
 * `company_uuid` is added by the caller (`withCompanyUuid`). The new-truck
 * window goes out only when typed: sending it records that a person confirmed it.
 */
export const policyFormToCreate = (
  values: InsurancePolicyCreateFormValues,
): Omit<PolicyCreate, "company_uuid"> => {
  const days = orNull(values.newly_acquired_days);
  const printed = orNull(values.insurer_name);
  return {
    insurer_vendor_uuid: values.insurer_vendor_uuid,
    agent_vendor_uuid: orNull(values.agent_vendor_uuid),
    ...(printed ? { insurer_name: printed } : {}),
    naic_number: orNull(values.naic_number),
    policy_number: orNull(values.policy_number),
    effective_on: orNull(values.effective_on),
    expires_on: orNull(values.expires_on),
    basis: unsetOrNull<"scheduled" | "reporter">(values.basis),
    ...(days ? { newly_acquired_days: Number(days) } : {}),
    new_unit_block: values.new_unit_block,
    notice_contact_uuid: unsetOrNull<string>(values.notice_contact_uuid),
    notes: orNull(values.notes),
    coverages: values.coverages.map(coverageFormToCreate),
  };
};

export const policyToEditForm = (policy: PolicyRead): InsurancePolicyEditFormValues => ({
  insurer_vendor_uuid: policy.insurer?.uuid ?? "",
  agent_vendor_uuid: policy.agent?.uuid ?? "",
  // Empty means "as the vendor's name": only a real difference is shown.
  insurer_name:
    policy.insurer && policy.insurer.name === policy.insurer_name ? "" : policy.insurer_name,
  naic_number: policy.naic_number ?? "",
  policy_number: policy.policy_number ?? "",
  effective_on: policy.effective_on ?? "",
  expires_on: policy.expires_on ?? "",
  basis: policy.basis ?? INSURANCE_COVERAGE_UNSET,
  newly_acquired_days: String(policy.newly_acquired_days),
  newly_acquired_confirmed: false,
  new_unit_block: policy.new_unit_block,
  notice_contact_uuid: policy.notice_contact_uuid ?? INSURANCE_COVERAGE_UNSET,
  notes: policy.notes ?? "",
});

/** The printed name to send: the backend resets it to the vendor's when a new vendor comes alone. */
const printedNameUpdate = (
  values: InsurancePolicyEditFormValues,
  policy: PolicyRead,
): Pick<PolicyUpdate, "insurer_name"> => {
  const printed = orNull(values.insurer_name);
  const vendorChanged =
    Boolean(values.insurer_vendor_uuid) && values.insurer_vendor_uuid !== policy.insurer?.uuid;
  if (printed) {
    return vendorChanged || printed !== policy.insurer_name ? { insurer_name: printed } : {};
  }
  // Cleared with the same vendor: back to the vendor's own name.
  return !vendorChanged && policy.insurer && policy.insurer.name !== policy.insurer_name
    ? { insurer_name: policy.insurer.name }
    : {};
};

/**
 * Every field goes out so clearing one clears it, except the insurer (never
 * cleared; the backend refuses) and the new-truck window, which is sent only
 * when changed or ticked as checked, since sending it stamps a confirmation.
 */
export const policyFormToUpdate = (
  values: InsurancePolicyEditFormValues,
  policy: PolicyRead,
): PolicyUpdate => {
  const days = orNull(values.newly_acquired_days);
  const windowTouched =
    days !== null &&
    (Number(days) !== policy.newly_acquired_days || values.newly_acquired_confirmed);
  return {
    ...(values.insurer_vendor_uuid && values.insurer_vendor_uuid !== policy.insurer?.uuid
      ? { insurer_vendor_uuid: values.insurer_vendor_uuid }
      : {}),
    ...printedNameUpdate(values, policy),
    agent_vendor_uuid: orNull(values.agent_vendor_uuid),
    naic_number: orNull(values.naic_number),
    policy_number: orNull(values.policy_number),
    effective_on: orNull(values.effective_on),
    expires_on: orNull(values.expires_on),
    basis: unsetOrNull<"scheduled" | "reporter">(values.basis),
    ...(windowTouched ? { newly_acquired_days: Number(days) } : {}),
    new_unit_block: values.new_unit_block,
    notice_contact_uuid: unsetOrNull<string>(values.notice_contact_uuid),
    notes: orNull(values.notes),
  };
};
