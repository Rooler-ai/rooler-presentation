import { z } from "zod";

const optionalNumber = z
  .string()
  .optional()
  .refine((s) => !s || s.trim() === "" || !Number.isNaN(Number(s)), {
    message: "Enter a valid number",
  });

/** Create/edit form for one inspection violation line (`InspectionViolationCreate`). */
export const createViolationFormSchema = z.object({
  code: z.string().trim().min(1, "Enter the code cited"),
  description: z.string().optional(),
  unit: z.string().optional(),
  out_of_service: z.boolean(),
  severity_weight: optionalNumber,
  fine_amount: optionalNumber,
});

export type CreateViolationFormValues = z.infer<typeof createViolationFormSchema>;
