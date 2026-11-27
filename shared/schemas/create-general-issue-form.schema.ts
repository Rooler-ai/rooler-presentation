import { z } from "zod";

import { GeneralIssueStatus } from "@/shared/api/generated/models";

/** Selected entity uuid, or `null`/`""` when nothing is picked. */
const entityRef = z
  .union([z.guid(), z.literal("")])
  .nullable()
  .optional();

/**
 * Create/edit general-issue form. Enums are reused from the Orval-generated
 * contract (`GeneralIssueCreate`/`GeneralIssueStatus`) so the form stays in sync
 * after regeneration. `priority` is a free-form string on the backend today —
 * the form drives it from a known options list, ready to swap to an enum once
 * one is published.
 */
export const createGeneralIssueFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(255, "Max 255 characters"),
  status: z.nativeEnum(GeneralIssueStatus),
  priority: z.string().nullable().optional(),
  assigned_department_uuid: entityRef,
  assignee_uuid: entityRef,
  description: z.string().optional(),
});

export type CreateGeneralIssueFormValues = z.infer<typeof createGeneralIssueFormSchema>;
