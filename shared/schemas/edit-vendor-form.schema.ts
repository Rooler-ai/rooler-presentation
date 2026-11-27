import { z } from "zod";

/**
 * Vendor detail page edit mode — one schema per card
 * (`features/vendors/lib/vendor-edit-forms.ts` maps record ⇄ form values and
 * diffs on Save). Same convention as `edit-broker-form.schema.ts`: every
 * field draft-friendly (empty string = "not set", cleared into `null` by the
 * diff mapper); options reuse `VENDOR_TYPE_OPTIONS`/`PAYMENT_METHOD_OPTIONS`
 * from `@/entities/vendor`, validation style from `create-vendor-form.schema.ts`.
 */

const optionalTrimmed = z.string().trim();

const optionalEmail = z
  .string()
  .trim()
  .refine((value) => value === "" || z.string().email().safeParse(value).success, {
    message: "Invalid email",
  });

/** Name / type / active status — the General card. */
export const editVendorGeneralFormSchema = z.object({
  name: z.string().trim().min(1, "Vendor name is required"),
  vendor_type: optionalTrimmed,
  is_active: z.boolean(),
});

export type EditVendorGeneralFormValues = z.infer<typeof editVendorGeneralFormSchema>;

/**
 * Email / phone — the shared `EntityContactCard`'s edit form (no website:
 * Vendor has no such field, unlike Broker). `phone` deliberately stays a
 * plain trimmed string, not `optionalPhoneSchema` (E.164-only) — same
 * reasoning as `editBrokerContactFormSchema`: Save must not block re-saving a
 * record whose legacy phone value it merely displayed unchanged.
 */
export const editVendorContactFormSchema = z.object({
  email: optionalEmail,
  phone: optionalTrimmed,
});

export type EditVendorContactFormValues = z.infer<typeof editVendorContactFormSchema>;

/** Address lines / city / state / postal code / country. */
export const editVendorAddressFormSchema = z.object({
  address_line1: optionalTrimmed,
  address_line2: optionalTrimmed,
  city: optionalTrimmed,
  state: optionalTrimmed,
  postal_code: optionalTrimmed,
  country: optionalTrimmed,
});

export type EditVendorAddressFormValues = z.infer<typeof editVendorAddressFormSchema>;

/**
 * Billing address. `same_as_address` mirrors `billing_same_as_address` —
 * while true the backend mirrors the primary address, so the card disables
 * these fields (same precedent as `VendorBillingAddressSection`, the section
 * this replaces).
 */
export const editVendorBillingAddressFormSchema = z.object({
  same_as_address: z.boolean(),
  address_line1: optionalTrimmed,
  address_line2: optionalTrimmed,
  city: optionalTrimmed,
  state: optionalTrimmed,
  postal_code: optionalTrimmed,
  country: optionalTrimmed,
});

export type EditVendorBillingAddressFormValues = z.infer<typeof editVendorBillingAddressFormSchema>;

/** Tax ID / payment terms / payment method / notes — the Billing card. */
export const editVendorBillingFormSchema = z.object({
  tax_id: optionalTrimmed,
  // kept as a string in the form; coerced to number|null in the diff mapper
  payment_terms_days: optionalTrimmed.refine((value) => value === "" || /^\d+$/.test(value), {
    message: "Must be a whole number of days",
  }),
  payment_method: optionalTrimmed,
  notes: optionalTrimmed,
});

export type EditVendorBillingFormValues = z.infer<typeof editVendorBillingFormSchema>;
