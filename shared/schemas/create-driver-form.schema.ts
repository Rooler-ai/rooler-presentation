import { z } from "zod";

import { DriverStatus } from "@/shared/api/generated/models";
import { toIsoDate } from "@/shared/lib/format";

import { optionalPasswordSchema } from "./password";
import { optionalPhoneSchema } from "./phone";

/** Trimmed, optional free text — an untouched field maps to `null` at the API edge. */
const optionalText = z.string().trim();

/** Earliest plausible date of birth — anything older is a typo. */
export const MIN_DATE_OF_BIRTH = "1900-01-01";

/**
 * ISO `yyyy-mm-dd`; lexicographic compare is safe for this format.
 *
 * Optional, as `DriverCreate` now has it — a driver is often added from a
 * hiring packet with no birth date on it. A date that IS entered still has to
 * be a real, plausible, non-future one, so a typo is caught here rather than
 * becoming a silently wrong record.
 */
const dateOfBirthSchema = z
  .string()
  .trim()
  .refine((value) => value === "" || !Number.isNaN(Date.parse(value)), "Enter a valid date")
  .refine((value) => value === "" || value >= MIN_DATE_OF_BIRTH, "Enter a plausible date of birth")
  .refine(
    (value) => value === "" || value <= toIsoDate(new Date()),
    "Date of birth can't be in the future",
  );

/**
 * "Personal details" — step 1 of the Add-driver wizard (Figma 1246:81985).
 *
 * The truck / trailer / dispatcher assignment is deliberately absent: the
 * refreshed flow moves it to the Contract step, which patches the driver once
 * it exists. So is employment status — the backend derives that one from the
 * active contract and accepts it on neither create nor update.
 *
 * Required here == required by `DriverCreate`: first name, last name and
 * email, and nothing else. Everything the endpoint accepts as null is optional
 * on this step too — a driver gets created from whatever the hiring packet
 * actually had, and the rest is filled in on the driver's own page.
 */
export const createDriverFormSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required"),
  last_name: z.string().trim().min(1, "Last name is required"),
  date_of_birth: dateOfBirthSchema,
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  /**
   * Optional, as `DriverCreate` has it. A driver is often added from a hiring
   * packet that has no number on it; a typed one still has to be valid E.164.
   */
  phone: optionalPhoneSchema,
  secondary_phone: optionalPhoneSchema,
  home_address_line1: optionalText,
  home_address_line2: optionalText,
  home_city: optionalText,
  home_state: optionalText,
  /** Operational status — the one status the create call accepts. */
  driver_status: z.nativeEnum(DriverStatus),
  /** Blank is fine — the backend auto-generates a login when it is omitted. */
  password: optionalPasswordSchema,
});

export type CreateDriverFormValues = z.infer<typeof createDriverFormSchema>;
