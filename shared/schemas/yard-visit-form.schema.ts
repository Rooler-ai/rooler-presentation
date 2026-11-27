import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy/company-uuid-schema";

/**
 * Plan or change a yard visit (`POST` / `PATCH /fleet/yard-visits`). Whether a
 * yard or a typed location was given is the server's call: its 422 says what to
 * do, and adds the Settings › Sites pointer when the company has no yards.
 */
export const yardVisitFormSchema = z.object({
  company_uuid: companyUuidSchema(true),
  driver_uuid: z.string().min(1, "Select a driver"),
  purpose: z.string().min(1, "Select a purpose"),
  planned_at: z.string().min(1, "Pick a date and time"),
  yard_uuid: z.string(),
  location_text: z.string().max(200, "At most 200 characters"),
  truck_uuid: z.string(),
  trailer_uuid: z.string(),
  new_truck_uuid: z.string(),
  return_on: z.string(),
  comment: z.string().max(2000, "At most 2000 characters"),
});
export type YardVisitFormValues = z.infer<typeof yardVisitFormSchema>;

/**
 * Check a driver in (`POST …/arrive`). `answers` follows the checklist's order
 * by index, because an item's key is free text and may not be a valid form path.
 * Required items are the server's rule too: its 422 names the ones left out.
 */
export const yardVisitArriveFormSchema = z.object({
  answers: z.array(z.object({ value: z.union([z.boolean(), z.string(), z.null()]) })),
  odometer: z.string().regex(/^\d*$/, "Enter a whole number"),
  note: z.string().max(2000, "At most 2000 characters"),
});
export type YardVisitArriveFormValues = z.infer<typeof yardVisitArriveFormSchema>;

/** The optional note on a no-show or a cancel. */
export const yardVisitCloseFormSchema = z.object({
  note: z.string().max(2000, "At most 2000 characters"),
});
export type YardVisitCloseFormValues = z.infer<typeof yardVisitCloseFormSchema>;
