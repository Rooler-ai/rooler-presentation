import { z } from "zod";

export const stageSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(2000).optional(),
  is_final: z.boolean(),
  expected_duration_days: z.coerce
    .number<number>()
    .int()
    .min(0, "Duration must be 0 or more")
    .nullable(),
  auto_progress_on_completion: z.boolean(),
  notify_on_entry: z.boolean(),
});

export type StageFormValues = z.infer<typeof stageSchema>;
