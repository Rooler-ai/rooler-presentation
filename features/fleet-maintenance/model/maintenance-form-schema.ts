import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import type { MaintenanceBulkCreate } from "./types";

/**
 * Create form for a fleet maintenance item. Mirrors the canonical create-truck
 * form style. Numeric fields are kept as strings in the form and coerced on
 * submit. Backend requires EXACTLY ONE of truck/trailer and at least one tracking
 * method (by date and/or by miles).
 */
/** Whole, positive integer entered as a string (digits only). */
const INT_RE = /^\d+$/;

/**
 * Fields shared by the create form and the detail page's edit draft — everything
 * but the vehicle: create picks MANY (one item per vehicle), edit holds ONE.
 */
const maintenanceFormObject = z.object({
  title: z.string().trim().min(1, "Name is required"),
  note: z.string().optional().default(""),

  assignee_uuid: z.string().optional().default(""),
  procedure_category_uuid: z.string().optional().default(""),
  procedure_uuid: z.string().optional().default(""),

  is_recurring: z.boolean().default(true),

  // Tracking by date.
  track_by_date: z.boolean().default(true),
  next_due_date: z.string().optional().default(""),
  date_interval_days: z.string().optional().default(""),
  date_advance_notice_days: z.string().optional().default(""),

  // Tracking by miles.
  track_by_miles: z.boolean().default(false),
  next_due_miles: z.string().optional().default(""),
  odometer_interval_miles: z.string().optional().default(""),
  miles_advance_notice: z.string().optional().default(""),
});

type MaintenanceRuleValues = z.infer<typeof maintenanceFormObject>;

/** The one vehicle of an existing item — exactly one of truck / trailer. */
const singleUnitFields = {
  unit_type: z.enum(["truck", "trailer"]).default("truck"),
  unit_uuid: z.string().min(1, "Select a truck or trailer"),
};

/**
 * Cross-field rules of a maintenance item — a named function, not an inline
 * `superRefine`, so the edit schema extends the plain object first and then
 * applies the very same rules.
 */
/**
 * Whether "Next due (mi)" must be filled while tracking by miles. An existing
 * item edits ONE vehicle and must say where its schedule stands; the create form
 * may leave it empty — the backend derives it per vehicle from the odometer and
 * the interval (BAC-431), which is the only figure that is right for a fleet.
 */
type RefineOptions = { requireNextDueMiles: boolean };

const refineMaintenance =
  ({ requireNextDueMiles }: RefineOptions) =>
  (v: MaintenanceRuleValues, ctx: z.RefinementCtx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });

    // Whole-number field: enforce required-when + digit format.
    const checkInt = (path: string, raw: string, label: string, required: boolean) => {
      const val = raw.trim();
      if (!val) {
        if (required) issue(path, `${label} is required`);
        return;
      }
      if (!INT_RE.test(val) || Number(val) < 1) {
        issue(path, `${label} must be a whole number (1 or more)`);
      }
    };

    if (!v.track_by_date && !v.track_by_miles) {
      issue("track_by_date", "Enable tracking by date and/or by miles");
    }

    if (v.track_by_date) {
      if (!v.next_due_date.trim()) issue("next_due_date", "Next due date is required");
      // Backend requires an interval for recurring date-tracked items.
      checkInt("date_interval_days", v.date_interval_days, "Interval (days)", v.is_recurring);
      checkInt(
        "date_advance_notice_days",
        v.date_advance_notice_days,
        "Advance notice (days)",
        false,
      );
    }

    if (v.track_by_miles) {
      checkInt("next_due_miles", v.next_due_miles, "Next due (mi)", requireNextDueMiles);
      checkInt(
        "odometer_interval_miles",
        v.odometer_interval_miles,
        "Interval (mi)",
        v.is_recurring,
      );
      checkInt("miles_advance_notice", v.miles_advance_notice, "Advance notice (mi)", false);
    }
  };

/** Backend cap on `POST /fleet/maintenance/bulk`: trucks + trailers per request. */
export const MAX_VEHICLES_PER_CREATE = 200;

/**
 * The create form: the same fields for every vehicle picked, and one item per
 * vehicle. Trucks and trailers mix; at least one, at most 200 in total.
 *
 * `company_uuid` is the one company every item lands in — the form's first
 * field under several selected companies (hidden and preset under one). The
 * vehicle pickers list that company's units only: the bulk create refuses
 * vehicles of different companies, or in the pool.
 */
export const maintenanceFormSchema = maintenanceFormObject
  .extend({
    company_uuid: companyUuidSchema(true),
    truck_uuids: z.array(z.string()).default([]),
    trailer_uuids: z.array(z.string()).default([]),
  })
  .superRefine((v, ctx) => {
    refineMaintenance({ requireNextDueMiles: false })(v, ctx);
    const total = v.truck_uuids.length + v.trailer_uuids.length;
    if (total === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["truck_uuids"],
        message: "Select at least one truck or trailer",
      });
    } else if (total > MAX_VEHICLES_PER_CREATE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["truck_uuids"],
        message: `At most ${MAX_VEHICLES_PER_CREATE} vehicles per request`,
      });
    }
  });

export type MaintenanceFormValues = z.infer<typeof maintenanceFormSchema>;

/** Empty form (create mode). */
export function maintenanceDefaultValues(): MaintenanceFormValues {
  return {
    company_uuid: "",
    title: "",
    note: "",
    truck_uuids: [],
    trailer_uuids: [],
    assignee_uuid: "",
    procedure_category_uuid: "",
    procedure_uuid: "",
    is_recurring: true,
    track_by_date: true,
    next_due_date: "",
    date_interval_days: "",
    date_advance_notice_days: "",
    track_by_miles: false,
    next_due_miles: "",
    odometer_interval_miles: "",
    miles_advance_notice: "",
  };
}

const orNull = (s: string) => (s.trim() ? s.trim() : null);
const orNum = (s: string) => (s.trim() ? Number(s) : null);

/**
 * Form → `POST /fleet/maintenance/bulk` body: the shared fields once, the
 * vehicles as lists. A single vehicle goes the same way — the bulk endpoint
 * takes a one-element list and answers with a one-element list. No
 * `company_uuid`: the form adds it through `withCompanyUuid`.
 */
export function maintenanceFormValuesToRequest(
  values: MaintenanceFormValues,
): MaintenanceBulkCreate {
  const byDate = values.track_by_date;
  const byMiles = values.track_by_miles;
  return {
    title: values.title.trim(),
    note: orNull(values.note),
    truck_uuids: values.truck_uuids,
    trailer_uuids: values.trailer_uuids,
    assignee_uuid: orNull(values.assignee_uuid),
    procedure_category_uuid: orNull(values.procedure_category_uuid),
    procedure_uuid: orNull(values.procedure_uuid),
    is_recurring: values.is_recurring,

    track_by_date: byDate,
    next_due_date: byDate ? orNull(values.next_due_date) : null,
    date_interval_days: byDate ? orNum(values.date_interval_days) : null,
    date_advance_notice_days: byDate ? orNum(values.date_advance_notice_days) : null,

    track_by_miles: byMiles,
    next_due_miles: byMiles ? orNull(values.next_due_miles) : null,
    odometer_interval_miles: byMiles ? orNull(values.odometer_interval_miles) : null,
    miles_advance_notice: byMiles ? orNull(values.miles_advance_notice) : null,
  };
}

/**
 * Edit draft of the detail page: the create fields plus `is_active`, which only
 * exists once the record does. Same cross-field rules as create — a record that
 * breaks them (tracking by miles with no miles) has to be fixed to be saved.
 */
export const maintenanceEditFormSchema = maintenanceFormObject
  .extend({ ...singleUnitFields, is_active: z.boolean().default(true) })
  .superRefine(refineMaintenance({ requireNextDueMiles: true }));

export type MaintenanceEditFormValues = z.infer<typeof maintenanceEditFormSchema>;
