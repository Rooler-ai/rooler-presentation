import { z } from "zod";

import { stateSchema, zipCodeSchema } from "./address";
import { optionalPhoneSchema } from "./phone";

export const createPlaceFormSchema = z.object({
  name: z.string().trim().min(1, "Place name is required"),
  street1: z.string().trim().min(1, "Street address is required"),
  street2: z.string(),
  city: z.string().trim().min(1, "City is required"),
  state: stateSchema,
  postal_code: zipCodeSchema,
  phone: optionalPhoneSchema,
  email: z
    .string()
    .transform((s) => s.trim())
    .pipe(z.union([z.literal(""), z.string().email("Invalid email")])),
});

export type CreatePlaceFormValues = z.infer<typeof createPlaceFormSchema>;
