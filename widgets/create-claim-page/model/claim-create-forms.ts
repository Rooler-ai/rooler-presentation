import { z } from "zod";

// Deep import: the `features/claims` barrel pulls the auth hooks (`next/server`) into this
// pure schema module and its test.
import { claimCreateFormSchema } from "@/features/claims/model/claim-create-form";
import { autoCreateClaimFormSchema } from "@/shared/schemas";
import { companyUuidSchema } from "@/shared/tenancy";

/**
 * The two create tabs' schemas plus the company the claim is filed under
 * (`ClaimCreate.company_uuid`): the form's first field under several selected
 * companies, hidden and preset under one. The unit pickers list that company's
 * units only — a unit of another company is a 400 — so it is asked first.
 */
export const manualClaimFormSchema = claimCreateFormSchema.safeExtend({
  company_uuid: companyUuidSchema(true),
});
export type ManualClaimFormValues = z.infer<typeof manualClaimFormSchema>;

/**
 * The driver is optional here (FRONTEND-320): the document often names none,
 * and the claim page asks for one later.
 */
export const autoClaimFormSchema = autoCreateClaimFormSchema
  .omit({ first_driver_uuid: true })
  .extend({
    company_uuid: companyUuidSchema(true),
    first_driver_uuid: z
      .union([z.guid(), z.literal("")])
      .nullable()
      .optional(),
  });
export type AutoClaimFormValues = z.infer<typeof autoClaimFormSchema>;

/** The pickers a company change empties: their rows belong to the old company. */
export const CLAIM_UNIT_FIELDS = [
  "first_driver_uuid",
  "second_driver_uuid",
  "truck_uuid",
  "trailer_uuid",
] as const;

/** The auto tab's pickers — one driver seat. */
export const AUTO_CLAIM_UNIT_FIELDS = ["first_driver_uuid", "truck_uuid", "trailer_uuid"] as const;

/**
 * `/safety/claims/new?incident_file={uuid}` — opened from an incident file, the
 * Manual Create File field starts on it (`incident_file_uuid`).
 */
export const OPEN_CLAIM_INCIDENT_FILE_PARAM = "incident_file";
