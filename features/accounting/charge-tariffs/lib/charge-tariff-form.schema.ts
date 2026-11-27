"use client";

import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import { RecurringDeductionFrequency } from "@/shared/api/generated/models";
import type {
  ChargeTariffCreate,
  ChargeTariffRead,
  ChargeTariffTermIn,
  ChargeTariffUpdate,
} from "@/shared/api/generated/models";
import { CONTRACT_TYPE_VALUES } from "@/shared/schemas";

const FREQUENCY_VALUES = [
  RecurringDeductionFrequency.weekly,
  RecurringDeductionFrequency.biweekly,
  RecurringDeductionFrequency.monthly,
  RecurringDeductionFrequency.yearly,
] as const;

const moneyString = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .regex(/^\d{1,12}(\.\d{1,2})?$/, "Invalid amount")
  .refine((s) => Number(s) > 0, { message: "Must be > 0" });

/** A term's override is empty (use the tariff's own amount) or a positive money string. */
const optionalMoneyString = z
  .string()
  .trim()
  .refine((s) => s === "" || /^\d{1,12}(\.\d{1,2})?$/.test(s), { message: "Invalid amount" })
  .refine((s) => s === "" || Number(s) > 0, { message: "Must be > 0" });

const termFormSchema = z.object({
  contract_type: z.enum(CONTRACT_TYPE_VALUES),
  /** Empty means "use the tariff's own amount" — see `ChargeTariffTermIn.amount`. */
  amount: optionalMoneyString,
  driver_bears: z.boolean(),
});

export type TariffTermFormValues = z.infer<typeof termFormSchema>;

export const chargeTariffFormSchema = z
  .object({
    /**
     * The company a NEW tariff belongs to (`ChargeTariffCreate.company_uuid`, required under
     * several selected companies). Optional here because the form also edits,
     * which never moves it; the dialog requires it on create.
     */
    company_uuid: companyUuidSchema(false),
    // Create-only on the backend (absent from `ChargeTariffUpdate`) — the form
    // still carries it so `financialTypeToFormValues`/edit-mode can populate
    // the locked display field; the update mapper below never sends it.
    financial_type_uuid: z.string().trim().min(1, "Select a financial type"),
    period: z.enum(FREQUENCY_VALUES),
    amount: moneyString,
    description: z.string().trim().max(1000, "Use at most 1000 characters"),
    terms: z.array(termFormSchema).min(1, "Add at least one contract-type term"),
  })
  // The backend keys terms by contract type — two rows for the same one is
  // an operator mistake ("Add term" seeds every new row at the same default
  // contract type), not a valid "both apply" state. Flag every row past the
  // first occurrence so each duplicate shows its own inline error.
  .superRefine((values, ctx) => {
    const seen = new Set<string>();
    values.terms.forEach((term, index) => {
      if (seen.has(term.contract_type)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["terms", index, "contract_type"],
          message: "Already has a term for this contract type",
        });
      }
      seen.add(term.contract_type);
    });
  });

export type ChargeTariffFormValues = z.infer<typeof chargeTariffFormSchema>;

const emptyTerm: TariffTermFormValues = {
  contract_type: CONTRACT_TYPE_VALUES[0],
  amount: "",
  driver_bears: true,
};

export const emptyChargeTariffTerm = (): TariffTermFormValues => ({ ...emptyTerm });

/** Maps an existing tariff (edit mode) or `null` (create mode) into form values. */
export const chargeTariffToFormValues = (
  tariff: ChargeTariffRead | null,
): ChargeTariffFormValues => ({
  company_uuid: tariff?.company.uuid ?? "",
  financial_type_uuid: tariff?.financial_type.uuid ?? "",
  period: tariff?.period ?? RecurringDeductionFrequency.monthly,
  amount: tariff?.amount ?? "",
  description: tariff?.description ?? "",
  terms: tariff?.terms.length
    ? tariff.terms.map((term) => ({
        contract_type: term.contract_type,
        amount: term.amount ?? "",
        driver_bears: term.driver_bears,
      }))
    : [emptyChargeTariffTerm()],
});

const termsToPayload = (terms: TariffTermFormValues[]): ChargeTariffTermIn[] =>
  terms.map((term) => ({
    contract_type: term.contract_type,
    amount: term.amount === "" ? null : term.amount,
    driver_bears: term.driver_bears,
  }));

export const chargeTariffFormValuesToCreate = (
  values: ChargeTariffFormValues,
): ChargeTariffCreate => ({
  financial_type_uuid: values.financial_type_uuid,
  period: values.period,
  amount: values.amount,
  description: values.description.trim() === "" ? null : values.description.trim(),
  terms: termsToPayload(values.terms),
});

/**
 * `financial_type_uuid` is absent here on purpose — `ChargeTariffUpdate`
 * doesn't accept it, the field is locked in the edit form. `terms` always
 * sends the FULL current set: the backend replaces whatever it's given
 * wholesale, there is no per-term patch.
 */
export const chargeTariffFormValuesToUpdate = (
  values: ChargeTariffFormValues,
): ChargeTariffUpdate => ({
  period: values.period,
  amount: values.amount,
  description: values.description.trim() === "" ? null : values.description.trim(),
  terms: termsToPayload(values.terms),
});
