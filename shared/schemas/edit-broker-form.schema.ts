import { z } from "zod";

/**
 * Broker detail page edit mode — one schema per card
 * (`features/broker/lib/broker-edit-forms.ts` maps record ⇄ form values and
 * diffs on Save). Same convention as `edit-work-order-form.schema.ts`: every
 * field draft-friendly (empty string = "not set", cleared into `null` by the
 * diff mapper).
 */

const optionalTrimmed = z.string().trim();

const optionalEmail = z
  .string()
  .trim()
  .refine((value) => value === "" || z.string().email().safeParse(value).success, {
    message: "Invalid email",
  });

/**
 * `BrokerRead.credit_score` — the real editable field (0–850), not the
 * derived `credit_rating` display string the pre-redesign section wrongly
 * wired as editable.
 */
const optionalCreditScore = z
  .string()
  .trim()
  .refine(
    (value) =>
      value === "" ||
      (Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 850),
    "Enter a credit score between 0 and 850",
  );

/** Name / MC number / status / credit score — the General card. */
export const editBrokerGeneralFormSchema = z.object({
  name: z.string().trim().min(1, "Broker name is required"),
  mc_number: optionalTrimmed,
  status: optionalTrimmed,
  credit_score: optionalCreditScore,
});

export type EditBrokerGeneralFormValues = z.infer<typeof editBrokerGeneralFormSchema>;

/**
 * Email / phone / website — the shared `EntityContactCard`'s edit form.
 * `phone` deliberately stays a plain trimmed string, not `optionalPhoneSchema`
 * (E.164-only): `BrokerRead`'s own docstring notes the read schema relaxes
 * phone/MC-number validation because legitimately-stored legacy/seed data
 * can violate the strict input rules (e.g. `"5551001"`), and Save must not
 * block re-saving a record whose phone it merely displayed unchanged. Same
 * reasoning already applied to `mc_number` above; the pre-redesign
 * `BrokerContactSection` validated neither field at all.
 */
export const editBrokerContactFormSchema = z.object({
  email: optionalEmail,
  phone: optionalTrimmed,
  website_url: optionalTrimmed,
});

export type EditBrokerContactFormValues = z.infer<typeof editBrokerContactFormSchema>;

/**
 * Address lines / city / state / postal code. `full_address` is server-
 * computed from these — always read-only, in both view and edit mode.
 */
export const editBrokerAddressFormSchema = z.object({
  address_line1: optionalTrimmed,
  address_line2: optionalTrimmed,
  city: optionalTrimmed,
  state: optionalTrimmed,
  postal_code: optionalTrimmed,
});

export type EditBrokerAddressFormValues = z.infer<typeof editBrokerAddressFormSchema>;
