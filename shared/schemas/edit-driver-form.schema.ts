import { z } from "zod";

import { optionalStateSchema, optionalZipCodeSchema } from "./address";
import { optionalUsStateSchema } from "./us-state";
import { optionalPhoneSchema } from "./phone";

/**
 * Schemas of the driver detail page's edit mode (Figma 1660:118675). One form
 * per card; every card diffs against its source record on Save, so all fields
 * are draft-friendly: empty string = "not set", cleared on submit into `null`
 * by the feature's diff mappers (features/drivers/lib/driver-edit-forms.ts).
 *
 * The Contract card is NOT here — it reuses `driverContractFormSchema` from
 * ./driver-contract-form.schema (same terms as the standalone contract form).
 */

const optionalTrimmed = z.string().trim();

const optionalEmail = z
  .string()
  .trim()
  .pipe(z.union([z.literal(""), z.string().email("Enter a valid email")]));

const optionalNonNegativeInt = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || (/^\d+$/.test(value) && Number.isFinite(Number(value))),
    "Enter a whole number",
  );

const isNonNegativeNumber = (value: string) => Number.isFinite(Number(value)) && Number(value) >= 0;

/** Sidebar "Personal Details" form → `PATCH /drivers/{uuid}` personal fields. */
export const editDriverPersonalFormSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required"),
  last_name: z.string().trim().min(1, "Last name is required"),
  /** ISO date or empty; bounds enforced by the DateField calendar. */
  date_of_birth: optionalTrimmed,
  /** "" | Gender enum value. */
  gender: optionalTrimmed,
  /** "" | MaritalStatus enum value. */
  marital_status: optionalTrimmed,
  /** "" | "yes" | "no" — Select over the boolean. */
  local_driver: optionalTrimmed,
  phone: optionalPhoneSchema,
  /** Informational second number — nothing dials or texts it (BAC-382). */
  secondary_phone: optionalPhoneSchema,
  /** 0 = not rated; stars set 1-5. */
  rating: z.number().int().min(0).max(5),
  home_address_line1: optionalTrimmed,
  home_address_line2: optionalTrimmed,
  home_city: optionalTrimmed,
  home_state: optionalStateSchema,
  home_postal_code: optionalZipCodeSchema,
});

export type EditDriverPersonalFormValues = z.infer<typeof editDriverPersonalFormSchema>;

/**
 * "Current assignments" card → `current_*_uuid` fields of `PATCH /drivers` +
 * the pair/unpair endpoints for the co-driver. Empty string = unassigned.
 * `current_dispatcher_uuid` / `managing_team_uuid` are the two slots of ONE
 * "Dispatcher" control (`EditManagerField`) — at most one is ever non-empty.
 * `payment_allocation` is the driver's own team-pay split and only makes
 * sense once a co-driver is set, so it's required exactly then.
 */
export const editDriverAssignmentsFormSchema = z
  .object({
    current_truck_uuid: optionalTrimmed,
    current_trailer_uuid: optionalTrimmed,
    current_dispatcher_uuid: optionalTrimmed,
    managing_team_uuid: optionalTrimmed,
    co_driver_uuid: optionalTrimmed,
    payment_allocation: z.string().trim(),
  })
  .superRefine((values, ctx) => {
    if (values.co_driver_uuid === "") return;
    const raw = values.payment_allocation;
    if (raw === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["payment_allocation"],
        message: "Enter the payment split",
      });
    } else if (!isNonNegativeNumber(raw) || Number(raw) > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["payment_allocation"],
        message: "Enter a percentage between 0 and 100",
      });
    }
  });

export type EditDriverAssignmentsFormValues = z.infer<typeof editDriverAssignmentsFormSchema>;

/** "Compliance record" card → driver-compliance create/update. */
export const editDriverComplianceFormSchema = z.object({
  driver_license: optionalTrimmed,
  // A US state's two letters: the API takes the licence state as a code only.
  license_state: optionalUsStateSchema("Choose the state the licence was issued in."),
  license_issue_date: optionalTrimmed,
  license_expiration: optionalTrimmed,
  med_card_issue_date: optionalTrimmed,
  med_card_expiration_date: optionalTrimmed,
  /** Months; whole numbers only. */
  total_experience: optionalNonNegativeInt,
  endorsement_list: z.array(z.string()),
});

export type EditDriverComplianceFormValues = z.infer<typeof editDriverComplianceFormSchema>;

/** Emergency "Contact" card → `PATCH /core/contacts/{uuid}` (person kind). */
export const editDriverContactFormSchema = z.object({
  first_name: optionalTrimmed,
  last_name: optionalTrimmed,
  phone: optionalPhoneSchema,
  relationship: optionalTrimmed,
  email: optionalEmail,
  address_line1: optionalTrimmed,
  address_line2: optionalTrimmed,
  city: optionalTrimmed,
  state: optionalStateSchema,
  postal_code: optionalZipCodeSchema,
  country: optionalTrimmed,
});

export type EditDriverContactFormValues = z.infer<typeof editDriverContactFormSchema>;

/**
 * "Card info" card → `PATCH /fuel/cards/{uuid}` — attribute fields only;
 * creating and (re)assigning cards lives on the Fuel cards page, the card
 * links there instead of duplicating that form. Booleans ride as
 * "" | "true" | "false" Select values.
 */
export const editDriverFuelCardFormSchema = z.object({
  nickname: optionalTrimmed,
  billable: optionalTrimmed,
  auto_calculate: optionalTrimmed,
});

export type EditDriverFuelCardFormValues = z.infer<typeof editDriverFuelCardFormSchema>;

/**
 * Dispatch-visibility flags rendered inside the Contract card but stored on the
 * DRIVER (BAC-300) — they ride `PATCH /drivers/{uuid}`, not the contract
 * endpoints. Booleans ride as "" | "yes" | "no" Select values.
 */
export const editDriverPreferencesFormSchema = z.object({
  show_trip_rates: optionalTrimmed,
  show_loaded_miles: optionalTrimmed,
  show_empty_miles: optionalTrimmed,
  attach_rc_on_dispatch: optionalTrimmed,
});

export type EditDriverPreferencesFormValues = z.infer<typeof editDriverPreferencesFormSchema>;
