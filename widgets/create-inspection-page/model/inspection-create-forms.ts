import type { z } from "zod";

import { autoCreateInspectionFormSchema, createInspectionFormSchema } from "@/shared/schemas";
import { companyUuidSchema } from "@/shared/tenancy";

/**
 * The two create tabs' schemas plus the company the inspection is filed under
 * (`InspectionCreate.company_uuid`): the form's first field under several
 * selected companies, hidden and preset under one. The driver / unit pickers
 * list that company's rows only — another company's is a 400 — so it is asked
 * first.
 */
export const manualInspectionFormSchema = createInspectionFormSchema.safeExtend({
  company_uuid: companyUuidSchema(true),
});
export type ManualInspectionFormValues = z.infer<typeof manualInspectionFormSchema>;

export const autoInspectionFormSchema = autoCreateInspectionFormSchema.safeExtend({
  company_uuid: companyUuidSchema(true),
});
export type AutoInspectionFormValues = z.infer<typeof autoInspectionFormSchema>;

/** The pickers a company change empties (their rows belong to the old company), unless pinned. */
export const INSPECTION_UNIT_FIELDS = [
  "first_driver_uuid",
  "second_driver_uuid",
  "truck_uuid",
  "trailer_uuid",
  "load_uuid",
] as const;

/** The auto tab's pickers — one driver seat. */
export const AUTO_INSPECTION_UNIT_FIELDS = [
  "first_driver_uuid",
  "truck_uuid",
  "trailer_uuid",
  "load_uuid",
] as const;
