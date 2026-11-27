import { z } from "zod";

/** Create/edit form for a global tag. Only `name` is required. */
export const tagFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  color: z.string().optional(),
  description: z.string().trim().optional(),
});

export type TagFormValues = z.infer<typeof tagFormSchema>;
