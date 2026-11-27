import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import type { WorkOrderCreate, WorkOrderLineItemCreate } from "./types";

/**
 * One row of the line-items grid. Every cell is a string — the form holds what
 * was typed and the mapper turns it into the numbers the backend stores, which
 * is also how the detail page's editor treats them.
 */
const lineItemSchema = z.object({
  task_name: z.string().optional().default(""),
  line_kind: z.string().optional().default("parts"),
  parts_cost: z.string().optional().default(""),
  parts_qty: z.string().optional().default(""),
  labor_cost: z.string().optional().default(""),
  labor_hours: z.string().optional().default(""),
  note: z.string().optional().default(""),
});

export type WorkOrderLineItemFormValues = z.infer<typeof lineItemSchema>;

export const emptyWorkOrderLineItem: WorkOrderLineItemFormValues = {
  task_name: "",
  line_kind: "parts",
  parts_cost: "",
  parts_qty: "",
  labor_cost: "",
  labor_hours: "",
  note: "",
};

/**
 * Create form for a work order. Most fields are optional — selects/pickers
 * hold "" when unset and are coerced to null on submit — but three rules
 * mirror what `POST /work-orders` now enforces with a 422:
 *
 * - a truck **or** a trailer (both together is fine, neither is not): the work
 *   order is repair work on a unit, and cost, service history and per-unit
 *   cost-per-mile all hang off that asset;
 * - `work_order_type`, because the person filing knows it now and nobody will
 *   ever classify thousands of historical work orders later;
 * - the number stays optional on purpose — leave it blank and the backend
 *   stamps the next one for the company (`WO-000042`).
 *
 * `company_uuid` is the company the work order is filed under — the form's
 * first field under several selected companies (hidden and preset under one).
 * The unit, driver and procedure pickers resolve against it, so it comes first.
 */
export const workOrderFormSchema = z
  .object({
    company_uuid: companyUuidSchema(true),
    work_order_number: z.string().optional().default(""),
    work_order_type: z.string().min(1, "Select a type").default(""),
    status: z.string().optional().default(""),
    payment_type: z.string().optional().default(""),
    vendor_uuid: z.string().optional().default(""),
    procedure_uuid: z.string().optional().default(""),
    truck_uuid: z.string().optional().default(""),
    trailer_uuid: z.string().optional().default(""),
    driver_uuid: z.string().optional().default(""),
    secondary_driver_uuid: z.string().optional().default(""),
    assignee_uuid: z.string().optional().default(""),
    // The company shop it's done at (a site with the `shop` role); `location`
    // stays free text for roadside / other repairs.
    site_uuid: z.string().optional().default(""),
    location: z.string().optional().default(""),
    scheduled_on: z.string().optional().default(""),
    due_date: z.string().optional().default(""),
    odometer: z.string().optional().default(""),
    invoice_id: z.string().optional().default(""),
    reference_number: z.string().optional().default(""),
    // Date and time are separate controls in the create page (as on the
    // inspection form), and rejoin into one `YYYY-MM-DDTHH:MM` on submit.
    checked_in_date: z.string().optional().default(""),
    checked_in_time: z.string().optional().default(""),
    checked_out_date: z.string().optional().default(""),
    checked_out_time: z.string().optional().default(""),
    latitude: z.string().optional().default(""),
    longitude: z.string().optional().default(""),

    // Parts and labour, and the tax charged on their subtotal. The backend
    // recomputes every total from these rows on save, so nothing here is a
    // figure the form owns.
    line_items: z.array(lineItemSchema),
    tax_is_percent: z.boolean(),
    tax_value: z.string().optional().default(""),
  })
  .superRefine((v, ctx) => {
    // Model-level rule on the backend, so it comes back without a field name;
    // hang it on the truck, the picker an operator reaches for first.
    if (!v.truck_uuid.trim() && !v.trailer_uuid.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["truck_uuid"],
        message: "Select a truck or a trailer",
      });
    }

    // The backend stores the shop pin as a pair — half a coordinate is a 400.
    if (Boolean(v.latitude.trim()) !== Boolean(v.longitude.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Latitude and longitude go together",
        path: [v.latitude.trim() ? "longitude" : "latitude"],
      });
    }
  });

export type WorkOrderFormValues = z.infer<typeof workOrderFormSchema>;

export const workOrderFormDefaults: WorkOrderFormValues = {
  company_uuid: "",
  work_order_number: "",
  work_order_type: "",
  status: "",
  payment_type: "",
  vendor_uuid: "",
  procedure_uuid: "",
  truck_uuid: "",
  trailer_uuid: "",
  driver_uuid: "",
  secondary_driver_uuid: "",
  assignee_uuid: "",
  site_uuid: "",
  location: "",
  scheduled_on: "",
  due_date: "",
  odometer: "",
  invoice_id: "",
  reference_number: "",
  checked_in_date: "",
  checked_in_time: "",
  checked_out_date: "",
  checked_out_time: "",
  latitude: "",
  longitude: "",
  line_items: [],
  tax_is_percent: false,
  tax_value: "",
};

const orNull = (s: string) => (s.trim() ? s.trim() : null);

/**
 * `YYYY-MM-DD` + `HH:MM` → the backend's `YYYY-MM-DDTHH:MM`. A time without a
 * date is meaningless, so it is dropped; a date without a time lands at
 * midnight, which is what the old single control wrote too.
 */
const joinDateTime = (date: string, time: string) =>
  date.trim() ? `${date.trim()}T${time.trim() || "00:00"}` : null;

/**
 * A row worth sending: one the operator actually typed something into. An
 * untouched blank row would otherwise post as a $0 line nobody added.
 */
const isFilledLine = (row: WorkOrderFormValues["line_items"][number]) =>
  Boolean(
    row.task_name.trim() ||
    row.note.trim() ||
    row.parts_cost.trim() ||
    row.parts_qty.trim() ||
    row.labor_cost.trim() ||
    row.labor_hours.trim(),
  );

/**
 * The body without `company_uuid` — the form adds it through `withCompanyUuid`,
 * which knows whether the page's one company makes it redundant.
 */
export function workOrderFormValuesToCreate(values: WorkOrderFormValues): WorkOrderCreate {
  const odo = values.odometer.trim() === "" ? null : Number(values.odometer);
  const lines: WorkOrderLineItemCreate[] = values.line_items.filter(isFilledLine).map((row) => ({
    task_name: row.task_name.trim() || null,
    line_kind: row.line_kind as WorkOrderLineItemCreate["line_kind"],
    // Blank cells are zero, not "unset" — the backend multiplies them.
    parts_cost: row.parts_cost.trim() || "0",
    parts_qty: row.parts_qty.trim() || "0",
    labor_cost: row.labor_cost.trim() || "0",
    labor_hours: row.labor_hours.trim() || "0",
    note: row.note.trim() || null,
  }));
  return {
    work_order_number: orNull(values.work_order_number),
    work_order_type: (orNull(values.work_order_type) as WorkOrderCreate["work_order_type"]) ?? null,
    status: (orNull(values.status) as WorkOrderCreate["status"]) ?? null,
    payment_type: (orNull(values.payment_type) as WorkOrderCreate["payment_type"]) ?? null,
    vendor_uuid: orNull(values.vendor_uuid),
    procedure_uuid: orNull(values.procedure_uuid),
    truck_uuid: orNull(values.truck_uuid),
    trailer_uuid: orNull(values.trailer_uuid),
    driver_uuid: orNull(values.driver_uuid),
    secondary_driver_uuid: orNull(values.secondary_driver_uuid),
    assignee_uuid: orNull(values.assignee_uuid),
    site_uuid: orNull(values.site_uuid),
    location: orNull(values.location),
    scheduled_on: orNull(values.scheduled_on),
    due_date: orNull(values.due_date),
    odometer: odo !== null && Number.isFinite(odo) ? odo : null,
    invoice_id: orNull(values.invoice_id),
    reference_number: orNull(values.reference_number),
    checked_in_at: joinDateTime(values.checked_in_date, values.checked_in_time),
    checked_out_at: joinDateTime(values.checked_out_date, values.checked_out_time),
    ...(lines.length > 0 && { line_items: lines }),
    // The flag rides along with the value: a tax of 10 says nothing until you
    // know whether it means 10% or $10.
    ...(values.tax_value.trim() && {
      tax_value: values.tax_value.trim(),
      tax_is_percent: values.tax_is_percent,
    }),
    // The schema guarantees the pair travels together.
    latitude: values.latitude.trim() ? Number(values.latitude) : null,
    longitude: values.longitude.trim() ? Number(values.longitude) : null,
  };
}

/**
 * Auto-create form — the AI extraction tab. The shop invoice carries the work
 * order: the backend reads the invoice and WO numbers, the shop's location, the
 * service date, the odometer, the tax and every parts/labour line, and computes
 * the totals from those lines rather than trusting the printed one.
 *
 * Only the file is required. The vendor, the unit, the driver and the procedure
 * are read off the page too and matched against the company's rows — exactly
 * and uniquely, never by a guess — so none of them is asked for up front. Every
 * uuid is an override: one that is sent wins outright and the document is not
 * consulted for that field.
 *
 * The vendor stays on the form because a shop's name is the match most likely
 * to be ambiguous (two of them really are both called "Joe's Truck Repair").
 * Truck and trailer live in the values but off screen: they are filled in only
 * when `/work-orders/auto` answers 422 because it could resolve neither — see
 * `getWorkOrderUnitUnresolvedError`.
 *
 * Plain strings rather than `.optional().default("")`: the form seeds them with
 * "", and a defaulted field's input type would drift from its output type,
 * which is what forces the resolver casts elsewhere.
 */
export const autoWorkOrderFormSchema = z.object({
  /** The company the invoice is matched against and the work order filed under. */
  company_uuid: companyUuidSchema(true),
  files: z.array(z.any()).min(1, "Attach at least one invoice"),
  vendor_uuid: z.string(),
  truck_uuid: z.string(),
  trailer_uuid: z.string(),
});

export type AutoWorkOrderFormValues = z.infer<typeof autoWorkOrderFormSchema>;

export const autoWorkOrderFormDefaults: AutoWorkOrderFormValues = {
  company_uuid: "",
  files: [],
  vendor_uuid: "",
  truck_uuid: "",
  trailer_uuid: "",
};
