"use client";

import { z } from "zod";

import { ReferralPayoutEligibility, ReferralPayoutTrigger } from "@/shared/api/generated/models";
import type { HRSettingsRead, HRSettingsUpsert } from "@/shared/api/generated/models";

/** Payout eligibility options, in display order. */
export const PAYOUT_ELIGIBILITY_VALUES = [
  ReferralPayoutEligibility.none,
  ReferralPayoutEligibility.drivers_only,
  ReferralPayoutEligibility.all_members,
] as const;

export const PAYOUT_ELIGIBILITY_LABELS: Record<ReferralPayoutEligibility, string> = {
  none: "None",
  drivers_only: "Drivers only",
  all_members: "All members",
};

/** Payout trigger options, in display order. */
export const PAYOUT_TRIGGER_VALUES = [
  ReferralPayoutTrigger.on_hire,
  ReferralPayoutTrigger.after_n_loads,
  ReferralPayoutTrigger.after_n_days,
  ReferralPayoutTrigger.manual,
] as const;

export const PAYOUT_TRIGGER_LABELS: Record<ReferralPayoutTrigger, string> = {
  on_hire: "On hire",
  after_n_loads: "After N loads",
  after_n_days: "After N days",
  manual: "Manual",
};

export const referralSettingsFormSchema = z.object({
  is_enabled: z.boolean(),
  // Bonus amount is an arbitrary-precision decimal returned as a string — keep it
  // as a string in the form and let the backend parse it.
  bonus_amount: z
    .string()
    .trim()
    .refine((v) => v === "" || !Number.isNaN(Number(v)), "Must be a number"),
  payout_eligibility: z.enum(PAYOUT_ELIGIBILITY_VALUES),
  payout_trigger: z.enum(PAYOUT_TRIGGER_VALUES),
  // Kept as a string in the form (digits-only on input) and parsed on submit.
  payout_threshold: z
    .string()
    .refine((v) => v === "" || Number.isInteger(Number(v)), "Whole number")
    .refine((v) => v === "" || Number(v) >= 0, "Must be ≥ 0"),
  terms: z.string(),
});

export type ReferralSettingsFormValues = z.infer<typeof referralSettingsFormSchema>;

/** Defaults for a company before its settings are first saved. */
const DEFAULT_FORM_VALUES: ReferralSettingsFormValues = {
  is_enabled: false,
  bonus_amount: "",
  payout_eligibility: ReferralPayoutEligibility.none,
  payout_trigger: ReferralPayoutTrigger.on_hire,
  payout_threshold: "",
  terms: "",
};

export const hrSettingsToFormValues = (
  row: HRSettingsRead | null | undefined,
): ReferralSettingsFormValues => {
  if (!row) return { ...DEFAULT_FORM_VALUES };

  return {
    is_enabled: row.is_enabled,
    bonus_amount: row.bonus_amount ?? "",
    payout_eligibility: row.payout_eligibility,
    payout_trigger: row.payout_trigger,
    payout_threshold:
      row.payout_threshold !== null && row.payout_threshold !== undefined
        ? String(row.payout_threshold)
        : "",
    terms: row.terms ?? "",
  };
};

/**
 * The PUT body. The steps are not in it: the backend derives them from the payout
 * settings and returns them on the read only.
 */
export const referralSettingsFormValuesToPayload = (
  values: ReferralSettingsFormValues,
): HRSettingsUpsert => {
  const threshold = values.payout_threshold.trim();
  const terms = values.terms.trim();

  return {
    is_enabled: values.is_enabled,
    bonus_amount: values.bonus_amount.trim() === "" ? null : values.bonus_amount.trim(),
    payout_eligibility: values.payout_eligibility,
    payout_trigger: values.payout_trigger,
    payout_threshold: threshold === "" ? null : Number(threshold),
    terms: terms === "" ? null : terms,
  };
};
