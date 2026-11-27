import { z } from "zod";

import { TaskStatus } from "@/shared/api/generated/models";

/** Selected user uuid, or `null`/`""` when nobody is assigned. */
const assigneeRef = z
  .union([z.guid(), z.literal("")])
  .nullable()
  .optional();

/**
 * Create/edit form for a task under a general issue. Status is reused from the
 * Orval-generated `TaskStatus` enum so the form stays in sync after regeneration.
 * `due_date` is an ISO `yyyy-mm-dd` string (empty = unset); `display_order` is a
 * non-negative integer.
 */
export const generalIssueTaskFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(255, "Max 255 characters"),
  status: z.nativeEnum(TaskStatus),
  assignee_uuid: assigneeRef,
  due_date: z.string().optional(),
  display_order: z.coerce
    .number({ error: "Must be a number" })
    .int("Must be a whole number")
    .min(0, "Must be 0 or greater"),
  note: z.string().optional(),
});

export type GeneralIssueTaskFormValues = z.infer<typeof generalIssueTaskFormSchema>;
