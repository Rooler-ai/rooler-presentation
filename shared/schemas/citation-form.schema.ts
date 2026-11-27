import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import { isBeforeIsoDate, isFutureIsoDate } from "./iso-date-text";
import { optionalUsStateSchema } from "./us-state";

/**
 * Safety › Tickets (handoff 14 §1): the "New ticket" / "Edit ticket" form.
 * Strings throughout — `""` is "not set" (an RHF default is never
 * `undefined`, and Radix forbids an empty select item) — the payload builders
 * in `features/safety-tickets/lib/citation-form.ts` turn them into the API's
 * nulls, numbers and the court date-time. The server is the judge of
 * everything else (seriousness, the 384.226 traffic-school refusal, the 409s).
 */

export const CITATION_OFFENSE_KINDS = [
  "moving",
  "non_moving",
  "equipment",
  "size_weight",
  "hos",
  "parking",
  "criminal",
  "other",
] as const;

export const CITATION_HANDLINGS = ["undecided", "pay", "fight", "traffic_school"] as const;

export const CITATION_HANDLED_BY = ["company", "driver", "legal_plan", "attorney"] as const;

export const CITATION_SERIOUS_KINDS = [
  "speeding_15_over",
  "reckless_driving",
  "erratic_lane_change",
  "following_too_closely",
  "fatal_crash_traffic_control",
  "no_cdl",
  "cdl_not_in_possession",
  "wrong_class_or_endorsement",
  "texting",
  "handheld_phone",
] as const;

/** "Led to a license action" as a select: `unknown` sends `null` (not known: needs review). */
export const CITATION_LICENSE_ACTION_VALUES = ["unknown", "yes", "no"] as const;

/** A money amount as typed: blank, or digits with up to two decimals. */
export const isMoneyText = (value: string): boolean =>
  value.trim() === "" || /^\d+(\.\d{1,2})?$/.test(value.trim());

/** The largest fine the form takes — anything past it is a slipped decimal point. */
export const CITATION_MAX_AMOUNT = 100_000;

const moneyText = z
  .string()
  .refine(isMoneyText, "Enter an amount like 250 or 250.00.")
  .refine(
    (value) => value.trim() === "" || Number(value) <= CITATION_MAX_AMOUNT,
    "A fine is at most 100,000.",
  );

/** A phone as typed — blank, or at least the ten digits of a US number among the punctuation. */
const phoneText = z
  .string()
  .trim()
  .max(40, "Keep the phone to 40 characters.")
  .refine(
    (value) => value === "" || value.replace(/\D/g, "").length >= 10,
    "Enter the phone with its area code.",
  );

const citationFields = {
  driver_uuid: z.string().min(1, "Choose the driver."),
  issued_on: z
    .string()
    .min(1, "Enter the offense date.")
    .refine((value) => !isFutureIsoDate(value), "The offense date can't be in the future."),
  citation_number: z.string().trim().max(60, "Keep the number to 60 characters."),
  state: optionalUsStateSchema(),
  location: z.string().max(255, "Keep the location to 255 characters."),
  offense_text: z.string().max(255, "Keep the charge to 255 characters."),
  offense_kind: z.enum(["", ...CITATION_OFFENSE_KINDS]),
  /** Digits only (the input sanitizes); the backend takes 0–150. */
  speed_over_mph: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{1,3}$/.test(value), "Enter whole mph over the limit.")
    .refine((value) => value === "" || Number(value) <= 150, "Up to 150 mph over."),
  in_cmv: z.boolean(),
  led_to_license_action: z.enum(CITATION_LICENSE_ACTION_VALUES),
  hazmat_placarded: z.boolean(),
  passenger_cmv: z.boolean(),
  oos_order_violated: z.boolean(),
  amount: moneyText,
  response_due_on: z.string(),
  court_name: z.string().max(255, "Keep the court name to 255 characters."),
  court_phone: phoneText,
  court_date: z.string(),
  court_time: z.string(),
  /** An IANA zone, `""` or the select's "the state's zone" = the state's own zone. */
  court_timezone: z.string(),
  handling: z.enum(CITATION_HANDLINGS),
  handled_by: z.enum(["", ...CITATION_HANDLED_BY]),
  legal_plan_vendor_uuid: z.string(),
  legal_plan_case_number: z.string().max(60, "Keep the case number to 60 characters."),
  attorney_contact_uuid: z.string(),
  owner_user_uuid: z.string(),
  truck_uuid: z.string(),
  /** The ticket photo / scan (`POST /safety/ticket-files`, purpose `ticket_photo`); `""` = none. */
  ticket_file_uuid: z.string(),
  notes: z.string().max(4000, "Keep the notes to 4000 characters."),
};

/**
 * The dates against each other: the plead-by day and the court day come after
 * the offense. Run even while a field is invalid (`when`), so the first Save
 * shows every problem at once (Zod 4 skips object refinements otherwise).
 */
const citationDateRules = (
  values: { issued_on: string; response_due_on: string; court_date: string },
  ctx: z.RefinementCtx,
) => {
  if (isBeforeIsoDate(values.response_due_on, values.issued_on)) {
    ctx.addIssue({
      code: "custom",
      path: ["response_due_on"],
      message: "Plead by comes before the offense date.",
    });
  }
  if (isBeforeIsoDate(values.court_date, values.issued_on)) {
    ctx.addIssue({
      code: "custom",
      path: ["court_date"],
      message: "The court date comes before the offense date.",
    });
  }
};

/**
 * "Edit ticket". No date ↔ time rule: the time picker can't be emptied, so a
 * time without a date simply means no court date (the payload drops it).
 */
export const citationFormSchema = z
  .object(citationFields)
  .superRefine(citationDateRules, { when: () => true });

export type CitationFormValues = z.infer<typeof citationFormSchema>;

/** "New ticket": the same fields plus the target company (`CompanyField`, hidden under one). */
export const citationCreateFormSchema = z
  .object({
    ...citationFields,
    company_uuid: companyUuidSchema(true),
  })
  .superRefine(citationDateRules, { when: () => true });

export type CitationCreateFormValues = z.infer<typeof citationCreateFormSchema>;

export const CITATION_FORM_DEFAULTS: CitationFormValues = {
  driver_uuid: "",
  issued_on: "",
  citation_number: "",
  state: "",
  location: "",
  offense_text: "",
  offense_kind: "",
  speed_over_mph: "",
  in_cmv: true,
  led_to_license_action: "unknown",
  hazmat_placarded: false,
  passenger_cmv: false,
  oos_order_violated: false,
  amount: "",
  response_due_on: "",
  court_name: "",
  court_phone: "",
  court_date: "",
  court_time: "",
  court_timezone: "",
  handling: "undecided",
  handled_by: "",
  legal_plan_vendor_uuid: "",
  legal_plan_case_number: "",
  attorney_contact_uuid: "",
  owner_user_uuid: "",
  truck_uuid: "",
  ticket_file_uuid: "",
  notes: "",
};

export const CITATION_CREATE_FORM_DEFAULTS: CitationCreateFormValues = {
  ...CITATION_FORM_DEFAULTS,
  company_uuid: "",
};
