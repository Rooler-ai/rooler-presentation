import { z } from "zod";

import {
  SOP_CATEGORIES,
  SOP_REGULATORY_KINDS,
  toSopCategory,
  toSopRegulatoryKind,
  type SopCategory,
  type SopCreate,
  type SopDetail,
  type SopUpdate,
} from "@/entities/sop/model"; // Deep: the barrel pulls the UI into vitest graphs.

/** The "copy from" select's blank choice (a select cannot hold `""` as an option). */
export const NO_COPY_SOURCE = "none";

export const SOP_DEFAULT_REVIEW_MONTHS = 12;

const titleSchema = z
  .string()
  .trim()
  .min(1, "Give the SOP a title.")
  .max(255, "Keep the title under 255 characters.");

const reviewMonthsSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "Enter a whole number of months.")
  .refine((value) => Number(value) >= 1 && Number(value) <= 60, "Between 1 and 60 months.");

const categorySchema = z.enum(SOP_CATEGORIES as [SopCategory, ...SopCategory[]]);

export const createSopFormSchema = z.object({
  department_uuid: z.string().min(1, "Pick the department that owns it."),
  title: titleSchema,
  category: categorySchema,
  review_every_months: reviewMonthsSchema,
  members_can_edit: z.boolean(),
  copy_from_sop_uuid: z.string(),
});
export type CreateSopFormValues = z.infer<typeof createSopFormSchema>;

/** A copy's starting point: the source SOP's department and category, its title marked as a copy. */
export interface SopCopySource {
  uuid: string;
  title: string;
  category: string;
  departmentUuid: string;
}

export function createSopFormDefaults(copyFrom?: SopCopySource | null): CreateSopFormValues {
  return {
    department_uuid: copyFrom?.departmentUuid ?? "",
    title: copyFrom ? `${copyFrom.title} (copy)` : "",
    category: copyFrom ? toSopCategory(copyFrom.category) : "other",
    review_every_months: String(SOP_DEFAULT_REVIEW_MONTHS),
    members_can_edit: false,
    copy_from_sop_uuid: copyFrom?.uuid ?? NO_COPY_SOURCE,
  };
}

export function createSopFormToBody(values: CreateSopFormValues): SopCreate {
  const copyFrom = values.copy_from_sop_uuid;
  return {
    department_uuid: values.department_uuid,
    title: values.title.trim(),
    category: values.category,
    review_every_months: Number(values.review_every_months),
    members_can_edit: values.members_can_edit,
    ...(copyFrom && copyFrom !== NO_COPY_SOURCE ? { copy_from_sop_uuid: copyFrom } : {}),
  };
}

export const sopSettingsFormSchema = z.object({
  title: titleSchema,
  category: categorySchema,
  review_every_months: reviewMonthsSchema,
  members_can_edit: z.boolean(),
  department_uuid: z.string().min(1, "Pick the department that owns it."),
  regulatory_kind: z.enum(SOP_REGULATORY_KINDS),
});
export type SopSettingsFormValues = z.infer<typeof sopSettingsFormSchema>;

export const sopSettingsFormDefaults = (sop: SopDetail): SopSettingsFormValues => ({
  title: sop.title,
  category: toSopCategory(sop.category),
  review_every_months: String(sop.review_every_months),
  members_can_edit: sop.members_can_edit,
  department_uuid: sop.department.uuid,
  regulatory_kind: toSopRegulatoryKind(sop.regulatory_kind),
});

/**
 * Only what changed goes in the PATCH; the department only for someone who
 * may move an SOP (`sop:publish` — anyone else is refused with 403); the
 * regulatory kind only for someone who publishes this SOP (`can_publish`).
 */
export function sopSettingsFormToBody(
  values: SopSettingsFormValues,
  sop: SopDetail,
  canMoveDepartment: boolean,
  canSetRegulatoryKind = false,
): SopUpdate {
  const body: SopUpdate = {};
  const title = values.title.trim();
  if (title !== sop.title) body.title = title;
  if (values.category !== sop.category) body.category = values.category;
  const months = Number(values.review_every_months);
  if (months !== sop.review_every_months) body.review_every_months = months;
  if (values.members_can_edit !== sop.members_can_edit)
    body.members_can_edit = values.members_can_edit;
  if (canMoveDepartment && values.department_uuid !== sop.department.uuid) {
    body.department_uuid = values.department_uuid;
  }
  if (canSetRegulatoryKind && values.regulatory_kind !== toSopRegulatoryKind(sop.regulatory_kind)) {
    body.regulatory_kind = values.regulatory_kind;
  }
  return body;
}

export const retireSopFormSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Say why in a few words (5 characters at least).")
    .max(2000, "Keep the reason under 2,000 characters."),
});
export type RetireSopFormValues = z.infer<typeof retireSopFormSchema>;
