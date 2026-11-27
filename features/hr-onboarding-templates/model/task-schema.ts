import { z } from "zod";

import { OnboardingTaskOwner } from "./types";

export const taskSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200),
    description: z.string().trim().max(2000).optional(),
    instructions: z.string().trim().max(5000).optional(),
    is_required: z.boolean(),
    requires_document_upload: z.boolean(),
    requires_approval: z.boolean(),
    task_owner: z.nativeEnum(OnboardingTaskOwner),
    default_assignee_user_uuid: z.guid().nullable(),
    estimated_duration_hours: z.coerce
      .number<number>()
      .int()
      .min(0, "Must be 0 or more")
      .nullable(),
    due_days_from_stage_entry: z.coerce
      .number<number>()
      .int()
      .min(0, "Must be 0 or more")
      .nullable(),
  })
  .refine(
    (v) => v.task_owner !== OnboardingTaskOwner.custom || v.default_assignee_user_uuid !== null,
    {
      path: ["default_assignee_user_uuid"],
      message: "Pick a person when the owner is 'Specific person'",
    },
  );

export type TaskFormValues = z.infer<typeof taskSchema>;
