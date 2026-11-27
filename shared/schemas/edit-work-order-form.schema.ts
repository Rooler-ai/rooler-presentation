import { z } from "zod";

/**
 * Work order detail page edit mode — one schema per card
 * (`features/work-orders/lib/work-order-edit-forms.ts` maps record ⇄ form
 * values and diffs on Save). All fields draft-friendly: empty string = "not
 * set", cleared into `null` by the diff mapper — same convention as
 * `edit-truck-form.schema.ts`.
 */

const optionalTrimmed = z.string().trim();

const optionalNonNegativeNumber = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || (Number.isFinite(Number(value)) && Number(value) >= 0),
    "Enter a valid number",
  );

/**
 * The shop pin — the repair shop's own geocoded address, set via
 * `PlacesAutocomplete`. Distinct from `location` (where the *issue* is,
 * an unrelated free-text field that lives on the General form instead):
 * the two read as duplicates when they sit on the same card, but they
 * answer different questions and can legitimately differ.
 */
export const editWorkOrderLocationFormSchema = z.object({
  latitude: optionalNonNegativeNumber,
  longitude: z
    .string()
    .trim()
    .refine((value) => value === "" || Number.isFinite(Number(value)), "Enter a valid number"),
});

export type EditWorkOrderLocationFormValues = z.infer<typeof editWorkOrderLocationFormSchema>;

/**
 * Truck / trailer / driver / assignee — who and what the work order is on —
 * plus scheduled/due dates, check-in/out timestamps and odometer at service.
 * One card, one form (Assignment).
 */
export const editWorkOrderAssignmentFormSchema = z
  .object({
    truck_uuid: optionalTrimmed,
    trailer_uuid: optionalTrimmed,
    driver_uuid: optionalTrimmed,
    secondary_driver_uuid: optionalTrimmed,
    assignee_uuid: optionalTrimmed,
    scheduled_on: optionalTrimmed,
    due_date: optionalTrimmed,
    checked_in_at: optionalTrimmed,
    checked_out_at: optionalTrimmed,
    odometer: optionalNonNegativeNumber,
  })
  .superRefine((values, ctx) => {
    // A work order is repair work on a unit, so clearing the last one is a 400
    // from the backend. Caught here, on the field
    // an operator reaches for first, rather than after a rejected save.
    if (!values.truck_uuid && !values.trailer_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["truck_uuid"],
        message: "Keep a truck or a trailer on the work order",
      });
    }
  });

export type EditWorkOrderAssignmentFormValues = z.infer<typeof editWorkOrderAssignmentFormSchema>;

/**
 * Vendor + payment identifiers. Bill, In Statement and the computed totals
 * are never here — read-only in both view and edit mode.
 */
export const editWorkOrderBillingFormSchema = z.object({
  vendor_uuid: optionalTrimmed,
  payment_type: optionalTrimmed,
  invoice_id: optionalTrimmed,
  reference_number: optionalTrimmed,
});

export type EditWorkOrderBillingFormValues = z.infer<typeof editWorkOrderBillingFormSchema>;

/**
 * Work order number, status/priority/type/category/procedure, plus
 * `location` (where the issue is, not the shop's address — see
 * `editWorkOrderLocationFormSchema`) — the aside's General card.
 * `procedure_category_uuid` only scopes the procedure picker (not a real
 * field on `WorkOrderUpdate`) — the diff mapper never sends it.
 * `site_uuid` is the company shop it's done at (a site with the `shop` role;
 * `null` clears) — `location` stays free text for roadside repairs.
 */
export const editWorkOrderGeneralFormSchema = z.object({
  work_order_number: optionalTrimmed,
  status: optionalTrimmed,
  priority: optionalTrimmed,
  work_order_type: optionalTrimmed,
  procedure_category_uuid: optionalTrimmed,
  procedure_uuid: optionalTrimmed,
  site_uuid: optionalTrimmed,
  location: optionalTrimmed,
});

export type EditWorkOrderGeneralFormValues = z.infer<typeof editWorkOrderGeneralFormSchema>;
