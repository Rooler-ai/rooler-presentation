"use client";

import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import { DriverCut } from "@/shared/api/generated/models";
import type {
  AccessorialPolicyCreate,
  AccessorialPolicyRead,
  AccessorialPolicyUpdate,
} from "@/shared/api/generated/models";

const DRIVER_CUT_VALUES = [
  DriverCut.full_amount,
  DriverCut.contract_percentage,
  DriverCut.fixed_amount,
  DriverCut.none,
] as const;

export { DRIVER_CUT_VALUES };

export const accessorialPolicyFormSchema = z
  .object({
    /**
     * The company a NEW policy belongs to (`AccessorialPolicyCreate.company_uuid`, required under
     * several selected companies). Optional here because the form also edits,
     * which never moves it; the dialog requires it on create.
     */
    company_uuid: companyUuidSchema(false),
    // Create-only on the backend (absent from `AccessorialPolicyUpdate`) — the
    // form still carries it to populate the locked display field on edit; the
    // update mapper below never sends it.
    financial_type_uuid: z.string().trim().min(1, "Select an accessorial type"),
    driver_cut: z.enum(DRIVER_CUT_VALUES),
    // Only meaningful for `fixed_amount` — the backend ignores it otherwise,
    // but an operator picking fixed_amount and leaving it blank is a mistake
    // worth catching before it becomes "every layover pays $0".
    cut_value: z.string().trim(),
    adds_to_rate: z.boolean(),
    notes: z.string().trim().max(1000, "Use at most 1000 characters"),
  })
  .superRefine((values, ctx) => {
    if (values.driver_cut !== DriverCut.fixed_amount) return;
    if (values.cut_value === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cut_value"],
        message: "Enter the fixed amount",
      });
      return;
    }
    if (!/^\d{1,12}(\.\d{1,2})?$/.test(values.cut_value) || Number(values.cut_value) <= 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cut_value"], message: "Invalid amount" });
    }
  });

export type AccessorialPolicyFormValues = z.infer<typeof accessorialPolicyFormSchema>;

/** Maps an existing policy (edit mode) or `null` (create mode) into form values. */
export const accessorialPolicyToFormValues = (
  policy: AccessorialPolicyRead | null,
): AccessorialPolicyFormValues => ({
  company_uuid: policy?.company.uuid ?? "",
  financial_type_uuid: policy?.financial_type.uuid ?? "",
  driver_cut: policy?.driver_cut ?? DriverCut.full_amount,
  cut_value: policy?.cut_value ?? "",
  adds_to_rate: policy?.adds_to_rate ?? false,
  notes: policy?.notes ?? "",
});

export const accessorialPolicyFormValuesToCreate = (
  values: AccessorialPolicyFormValues,
): AccessorialPolicyCreate => ({
  financial_type_uuid: values.financial_type_uuid,
  driver_cut: values.driver_cut,
  cut_value: values.driver_cut === DriverCut.fixed_amount ? values.cut_value : null,
  adds_to_rate: values.adds_to_rate,
  notes: values.notes.trim() === "" ? null : values.notes.trim(),
});

/** `financial_type_uuid` is absent here on purpose — it is create-only and locked in the edit form. */
export const accessorialPolicyFormValuesToUpdate = (
  values: AccessorialPolicyFormValues,
): AccessorialPolicyUpdate => ({
  driver_cut: values.driver_cut,
  cut_value: values.driver_cut === DriverCut.fixed_amount ? values.cut_value : null,
  adds_to_rate: values.adds_to_rate,
  notes: values.notes.trim() === "" ? null : values.notes.trim(),
});
