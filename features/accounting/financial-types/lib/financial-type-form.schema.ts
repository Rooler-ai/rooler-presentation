"use client";

import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import { FinancialTypeCategory } from "@/shared/api/generated/models";
import type {
  FinancialTypeCreate,
  FinancialTypeRead,
  FinancialTypeUpdate,
} from "@/shared/api/generated/models";

const CATEGORY_VALUES = [
  FinancialTypeCategory.deduction,
  FinancialTypeCategory.pay,
  FinancialTypeCategory.accessory,
  FinancialTypeCategory.balance,
] as const;

export const financialTypeFormSchema = z.object({
  /**
   * The company a NEW type belongs to (`FinancialTypeCreate.company_uuid`,
   * required under several selected companies). Optional here because the
   * form also edits, which never moves a type; the dialog requires it on create.
   */
  company_uuid: companyUuidSchema(false),
  name: z.string().trim().min(1, "Enter a name").max(255, "Use at most 255 characters"),
  description: z.string().trim().max(1000, "Use at most 1000 characters"),
  category: z.enum(CATEGORY_VALUES),
});

export type FinancialTypeFormValues = z.infer<typeof financialTypeFormSchema>;

/** Maps an existing type (edit mode) or `null` (create mode) into form values. */
export const financialTypeToFormValues = (
  type: FinancialTypeRead | null,
  defaultCompanyUuid: string | null = null,
): FinancialTypeFormValues => ({
  company_uuid: type ? (type.company?.uuid ?? "") : (defaultCompanyUuid ?? ""),
  name: type?.name ?? "",
  description: type?.description ?? "",
  category: type?.category ?? FinancialTypeCategory.deduction,
});

const trimToNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

export const financialTypeFormValuesToCreate = (
  values: FinancialTypeFormValues,
): FinancialTypeCreate => ({
  name: values.name.trim(),
  description: trimToNull(values.description),
  category: values.category,
});

/** The category is fixed once created — only name and description are patchable. */
export const financialTypeFormValuesToUpdate = (
  values: FinancialTypeFormValues,
): FinancialTypeUpdate => ({
  name: values.name.trim(),
  description: trimToNull(values.description),
});
