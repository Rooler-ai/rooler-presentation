import { z } from "zod";

/** "Mark as ours" — the reason `POST …/mark-ours` requires (3–500 characters). */
export const markOursFormSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Say why in at least 3 characters.")
    .max(500, "Keep it under 500 characters."),
});

export type MarkOursFormValues = z.infer<typeof markOursFormSchema>;
