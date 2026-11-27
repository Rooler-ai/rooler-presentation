import { z } from "zod";

/** Assign-driver popup on the load details header (created → assigned). */
export const assignDriverFormSchema = z.object({
  driver_uuid: z.string().min(1, "Select a driver"),
});

export type AssignDriverFormValues = z.infer<typeof assignDriverFormSchema>;
