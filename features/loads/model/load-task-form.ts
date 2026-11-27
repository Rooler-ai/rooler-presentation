import { z } from "zod";

import { LoadTaskPriority } from "@/shared/api/generated/models";
import { loadTaskFormSchema as baseLoadTaskFormSchema } from "@/shared/schemas";

/** The API's default for a task created without one. */
export const DEFAULT_LOAD_TASK_PRIORITY: LoadTaskPriority = LoadTaskPriority.medium;

/**
 * The load task form (inline create and the dialog's edit): the shared schema
 * plus `priority` (`low | medium | high | urgent`, the API's `LoadTaskPriority`).
 */
export const loadTaskFormSchema = baseLoadTaskFormSchema.extend({
  priority: z.enum(LoadTaskPriority),
});

export type LoadTaskFormValues = z.infer<typeof loadTaskFormSchema>;

/** The API types `priority` as a plain string on reads; anything unknown draws as the default. */
export const loadTaskPriority = (value: string | null | undefined): LoadTaskPriority =>
  value && Object.hasOwn(LoadTaskPriority, value)
    ? (value as LoadTaskPriority)
    : DEFAULT_LOAD_TASK_PRIORITY;
