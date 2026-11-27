"use client";

import { z } from "zod";

import { ContractStatus, ContractType, RateType } from "@/shared/api/generated/models";
import type {
  DriverContractCreate,
  DriverContractRead,
  DriverContractUpdate,
  HireContractTerms,
} from "@/shared/api/generated/models";

/** Contract types in the order they appear in the select. */
export const CONTRACT_TYPE_VALUES = [
  ContractType.company_cpm,
  ContractType.company_percentage,
  ContractType.lease_operator,
  ContractType.lease_owner,
  ContractType.owner_operator,
] as const;

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  company_cpm: "Company CPM",
  company_percentage: "Company percentage",
  lease_operator: "Lease operator",
  lease_owner: "Lease owner",
  owner_operator: "Owner operator",
};

export const RATE_TYPE_VALUES = [RateType.cpm, RateType.percentage] as const;

export const RATE_TYPE_LABELS: Record<RateType, string> = {
  cpm: "CPM",
  percentage: "Percentage",
};

const isContractType = (value: string): value is ContractType =>
  (CONTRACT_TYPE_VALUES as readonly string[]).includes(value);

/**
 * The rate method follows from the contract type: Company CPM pays per mile,
 * everything else (company percentage, lease, owner operator) pays a percentage
 * of gross. Used where the form derives `rate_type` instead of asking for it.
 */
export const deriveRateTypeFromContractType = (contractType: string): RateType | "" => {
  if (!isContractType(contractType)) return "";
  return contractType === ContractType.company_cpm ? RateType.cpm : RateType.percentage;
};

const isRateType = (value: string): value is RateType =>
  (RATE_TYPE_VALUES as readonly string[]).includes(value);

const isNonNegativeNumber = (value: string) => Number.isFinite(Number(value)) && Number(value) >= 0;

/** Optional numeric text input — empty allowed, otherwise a non-negative number. */
const optionalNonNegativeNumber = z
  .string()
  .trim()
  .refine((v) => v === "" || isNonNegativeNumber(v), "Enter a valid number");

/** Optional whole days, as the API accepts them (0–365). */
const optionalNoticeDays = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) <= 365), "Enter whole days, 365 at most")
  .optional();

/**
 * Contract *terms* fields — everything except the `driver_uuid` binding. Shared
 * between the standalone driver-contract form and the hire dialog (where the
 * driver is provisioned in the same request, so there's no driver to pick).
 * `contract_type` / `rate_type` are kept as plain strings so an empty draft
 * value is representable; `refineContractTerms` enforces a valid selection.
 */
const contractTermsShape = {
  contract_type: z.string(),
  contract_number: z.string().trim().max(100, "Use at most 100 characters"),
  rate_type: z.string(),
  loaded_cpm: optionalNonNegativeNumber,
  empty_cpm: optionalNonNegativeNumber,
  rate_value: z.string().trim(),
  hold_weeks: optionalNonNegativeNumber,
  termination_notice_days: optionalNoticeDays,
  contract_start_date: z.string().trim(),
  contract_end_date: z.string().trim(),
} as const;

/** Cross-field validation for the contract terms (no `driver_uuid` dependency). */
const refineContractTerms = (
  values: {
    contract_type: string;
    rate_type: string;
    loaded_cpm: string;
    rate_value: string;
  },
  ctx: z.RefinementCtx,
) => {
  if (!isContractType(values.contract_type)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["contract_type"],
      message: "Select a contract type",
    });
  }

  if (!isRateType(values.rate_type)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["rate_type"],
      message: "Select a rate type",
    });
    return;
  }

  if (values.rate_type === RateType.cpm && values.loaded_cpm.trim() === "") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["loaded_cpm"],
      message: "Enter the loaded CPM",
    });
  }

  if (values.rate_type === RateType.percentage) {
    const raw = values.rate_value.trim();
    if (raw === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rate_value"],
        message: "Enter a percentage",
      });
    } else if (!isNonNegativeNumber(raw) || Number(raw) > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rate_value"],
        message: "Enter a percentage between 0 and 100",
      });
    }
  }
};

/** Reusable contract-terms schema (used by the hire dialog). */
export const contractTermsSchema = z.object(contractTermsShape).superRefine(refineContractTerms);

export type ContractTermsFormValues = z.infer<typeof contractTermsSchema>;

export const driverContractFormSchema = z
  .object({
    driver_uuid: z.string().min(1, "Select a driver"),
    ...contractTermsShape,
  })
  .superRefine(refineContractTerms);

export type DriverContractFormValues = z.infer<typeof driverContractFormSchema>;

/** Blank contract-terms values for a fresh hire dialog. */
export const emptyContractTermsValues: ContractTermsFormValues = {
  contract_type: "",
  contract_number: "",
  rate_type: "",
  loaded_cpm: "",
  empty_cpm: "",
  rate_value: "",
  hold_weeks: "",
  termination_notice_days: "",
  contract_start_date: "",
  contract_end_date: "",
};

/**
 * Read value → text input. Takes strings too: money reads back as a decimal
 * string (`rate_value`), while the CPM legs and `hold_weeks` are still numbers.
 * The field keeps whatever the backend stored — an edit form shows what is on
 * file, and `numberOrNull` turns it back into a number on submit.
 */
const toFieldText = (value: number | string | null | undefined): string =>
  value === null || value === undefined ? "" : String(value);

/**
 * Maps an existing contract (edit mode) or `null` (create mode) into form values.
 * Empty CPM reads from `deadhead` — the backend's key for empty/deadhead miles —
 * falling back to a legacy `empty` key if present.
 */
export const driverContractToFormValues = (
  contract: DriverContractRead | null,
): DriverContractFormValues => ({
  driver_uuid: contract?.driver_uuid ?? "",
  contract_type: contract?.contract_type ?? "",
  contract_number: contract?.contract_number ?? "",
  rate_type: contract?.rate_type ?? "",
  loaded_cpm: toFieldText(contract?.cpm_rates?.loaded),
  empty_cpm: toFieldText(contract?.cpm_rates?.deadhead ?? contract?.cpm_rates?.empty),
  rate_value: toFieldText(contract?.rate_value),
  hold_weeks: toFieldText(contract?.hold_weeks),
  termination_notice_days: toFieldText(contract?.termination_notice_days),
  contract_start_date: contract?.contract_start_date ?? "",
  contract_end_date: contract?.contract_end_date ?? "",
});

const trimToNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

const numberOrNull = (value: string): number | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : Number(trimmed);
};

const buildCpmRates = (values: ContractTermsFormValues): Record<string, number> | null => {
  const rates: Record<string, number> = {};
  if (values.loaded_cpm.trim() !== "") rates.loaded = Number(values.loaded_cpm);
  if (values.empty_cpm.trim() !== "") rates.deadhead = Number(values.empty_cpm);
  return Object.keys(rates).length > 0 ? rates : null;
};

/** Shared rate fields between create and update payloads (validated values only). */
const toRatePayload = (values: ContractTermsFormValues) => {
  const rateType = values.rate_type as RateType;
  return {
    contract_type: values.contract_type as ContractType,
    contract_number: trimToNull(values.contract_number),
    rate_type: rateType,
    rate_value: rateType === RateType.percentage ? numberOrNull(values.rate_value) : null,
    cpm_rates: rateType === RateType.cpm ? buildCpmRates(values) : null,
    hold_weeks: numberOrNull(values.hold_weeks),
    termination_notice_days: numberOrNull(values.termination_notice_days ?? ""),
    contract_start_date: trimToNull(values.contract_start_date),
    contract_end_date: trimToNull(values.contract_end_date),
  };
};

export const driverContractFormValuesToCreate = (
  values: DriverContractFormValues,
): DriverContractCreate => ({
  driver_uuid: values.driver_uuid,
  // `status` is required by the API but not part of this form — new contracts
  // start active.
  status: ContractStatus.active,
  ...toRatePayload(values),
});

export const driverContractFormValuesToUpdate = (
  values: DriverContractFormValues,
): DriverContractUpdate => toRatePayload(values);

/**
 * Maps validated contract-terms values into the `HireContractTerms` payload the
 * consolidated hire endpoint expects — same shape as a contract create minus the
 * `driver_uuid` (provisioned in the same request) and `status` (forced pending).
 */
export const contractTermsFormValuesToHireTerms = (
  values: ContractTermsFormValues,
): HireContractTerms => ({
  ...toRatePayload(values),
  contract_type: values.contract_type as ContractType,
});
