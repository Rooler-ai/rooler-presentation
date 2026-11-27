import { z } from "zod";

import { optionalStateSchema, optionalZipCodeSchema } from "./address";
import { optionalPhoneSchema } from "./phone";
import { passwordSchema } from "./password";

const optionalTrimmed = z
  .string()
  .optional()
  .transform((s) => (s ?? "").trim());

export const createVendorFormSchema = z
  .object({
    name: z.string().trim().min(1, "Vendor name is required"),
    vendor_type: optionalTrimmed,
    email: z
      .string()
      .optional()
      .transform((s) => (s ?? "").trim())
      .refine((s) => s === "" || z.string().email().safeParse(s).success, {
        message: "Invalid email",
      }),
    phone: optionalPhoneSchema,
    address_line1: optionalTrimmed,
    address_line2: optionalTrimmed,
    city: optionalTrimmed,
    state: optionalStateSchema,
    postal_code: optionalZipCodeSchema,
    country: optionalTrimmed,
    // When true, billing mirrors the primary address (backend bool) and the
    // billing inputs are hidden/ignored.
    billing_same_as_address: z.boolean(),
    billing_address_line1: optionalTrimmed,
    billing_address_line2: optionalTrimmed,
    billing_city: optionalTrimmed,
    billing_state: optionalStateSchema,
    billing_postal_code: optionalZipCodeSchema,
    billing_country: optionalTrimmed,
    tax_id: optionalTrimmed,
    // kept as a string in the form; coerced to number|undefined in the mapper
    payment_terms_days: optionalTrimmed.refine((s) => s === "" || /^\d+$/.test(s), {
      message: "Must be a whole number of days",
    }),
    payment_method: optionalTrimmed,
    notes: optionalTrimmed,
    // Provisions a real app login (User + CompanyUser role `owner_operator` +
    // WorkOS identity) — the same thing `POST /drivers` does. `first_name`/
    // `last_name` are left optional even while this is on: the backend falls
    // back to splitting `name` when they're blank, so there's nothing to
    // enforce client-side.
    create_login: z.boolean(),
    first_name: optionalTrimmed,
    last_name: optionalTrimmed,
    password: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    if (!values.create_login) return;
    const result = passwordSchema.safeParse(values.password ?? "");
    if (!result.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["password"],
        message: result.error.issues[0]?.message ?? "Enter a password",
      });
    }
  });

export type CreateVendorFormValues = z.infer<typeof createVendorFormSchema>;
