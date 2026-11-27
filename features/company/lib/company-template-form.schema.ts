import { z } from "zod";

import type { CompanyTemplateCreate, CompanyTemplateUpdate } from "@/shared/api/generated/models";

const jsonTextToObjectOrNull = (s: string): Record<string, unknown> | null => {
  const t = s.trim();
  if (t === "") return null;
  return JSON.parse(t) as Record<string, unknown>;
};

const isValidJsonObjectOrEmpty = (s: string): boolean => {
  const t = s.trim();
  if (t === "") return true;
  try {
    const parsed = JSON.parse(t) as unknown;
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed);
  } catch {
    return false;
  }
};

export const companyTemplateAttachFormSchema = z.object({
  template_uuid: z.string().trim().min(1, "Template is required"),
  theme: z.string().max(255, "Use at most 255 characters").optional(),
  params_json: z
    .string()
    .refine(isValidJsonObjectOrEmpty, "Invalid JSON object"),
});

export type CompanyTemplateAttachFormValues = z.infer<typeof companyTemplateAttachFormSchema>;

export const companyTemplateAttachFormValuesToCreate = (
  values: CompanyTemplateAttachFormValues,
): CompanyTemplateCreate => ({
  template_uuid: values.template_uuid,
  theme: values.theme?.trim() ? values.theme.trim() : null,
  params: jsonTextToObjectOrNull(values.params_json),
});

export const companyTemplateEditFormSchema = z.object({
  theme: z.string().max(255, "Use at most 255 characters").optional(),
  params_json: z
    .string()
    .refine(isValidJsonObjectOrEmpty, "Invalid JSON object"),
});

export type CompanyTemplateEditFormValues = z.infer<typeof companyTemplateEditFormSchema>;

export const companyTemplateEditFormValuesToUpdate = (
  values: CompanyTemplateEditFormValues,
): CompanyTemplateUpdate => ({
  theme: values.theme?.trim() ? values.theme.trim() : null,
  params: jsonTextToObjectOrNull(values.params_json),
});

