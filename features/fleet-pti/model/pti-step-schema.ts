import { z } from "zod";

export const ptiStepSchema = z
  .object({
    label: z.string().trim().min(1, "Label is required").max(255),
    description: z.string().trim().max(2000).optional().default(""),
    applies_to: z.enum(["truck", "trailer", "both", "general"]),
    response_type: z.enum(["pass_fail", "photo", "text", "number", "location"]),
    is_required: z.boolean(),
    min_photos: z.coerce.number().int().min(0),
    max_photos: z.coerce.number().int().min(0),
    example_image_urls: z.array(z.string()).default([]),
  })
  .refine((d) => d.max_photos === 0 || d.max_photos >= d.min_photos, {
    message: "Max photos must be ≥ min photos",
    path: ["max_photos"],
  });

export type PtiStepFormValues = z.infer<typeof ptiStepSchema>;
