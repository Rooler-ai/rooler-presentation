import { z } from "zod";

import { optionalPhoneSchema } from "./phone";

const optionalTrimmed = z
  .string()
  .optional()
  .transform((s) => (s ?? "").trim());

export const createBrokerFormSchema = z.object({
  name: z.string().trim().min(1, "Broker name is required"),
  email: z
    .string()
    .optional()
    .transform((s) => (s ?? "").trim())
    .refine((s) => s === "" || z.string().email().safeParse(s).success, {
      message: "Invalid email",
    }),
  phone: optionalPhoneSchema,
  mc_number: optionalTrimmed,
});

export type CreateBrokerFormValues = z.infer<typeof createBrokerFormSchema>;
