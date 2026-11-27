/**
 * Record ⇄ form-values mapper and Save-time diff builder for the maintenance
 * detail page's edit mode — same convention as `features/fleet-issues/lib/
 * issue-edit-forms.ts`.
 */

import type { MaintenanceEditFormValues } from "../model/maintenance-form-schema";
import type { MaintenanceRead, MaintenanceUpdate } from "../model/types";

/**
 * Miles come back as decimal strings ("15000.00") while the form edits whole
 * numbers — seed the draft with the whole part so an untouched value passes the
 * digits-only rule instead of failing validation the user never caused.
 */
const wholeNumber = (value: number | string | null | undefined): string => {
  if (value == null || value === "") return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(Math.round(parsed)) : "";
};

/** Seeds the whole edit form from the stored record. */
export const toMaintenanceEditFormValues = (m: MaintenanceRead): MaintenanceEditFormValues => ({
  title: m.title ?? "",
  note: m.note ?? "",
  unit_type: m.trailer ? "trailer" : "truck",
  unit_uuid: m.trailer?.uuid ?? m.truck?.uuid ?? "",
  assignee_uuid: m.assignee?.uuid ?? "",
  procedure_category_uuid: m.procedure_category?.uuid ?? "",
  procedure_uuid: m.procedure?.uuid ?? "",
  is_recurring: m.is_recurring ?? false,
  is_active: m.is_active !== false,
  track_by_date: m.track_by_date ?? false,
  next_due_date: m.next_due_date ? m.next_due_date.slice(0, 10) : "",
  date_interval_days: wholeNumber(m.date_interval_days),
  date_advance_notice_days: wholeNumber(m.date_advance_notice_days),
  track_by_miles: m.track_by_miles ?? false,
  next_due_miles: wholeNumber(m.next_due_miles),
  odometer_interval_miles: wholeNumber(m.odometer_interval_miles),
  miles_advance_notice: wholeNumber(m.miles_advance_notice),
});

const orNull = (value: string): string | null => (value.trim() ? value.trim() : null);
const orNumber = (value: string): number | null => (value.trim() ? Number(value) : null);

/**
 * Save diff — only what actually changed, so a Save that touched one field does
 * not rewrite the rest of the record.
 *
 * `truck_uuid` / `trailer_uuid` are one choice in the draft: switching the unit
 * type nulls the counterpart in the same PATCH, because the API accepts exactly
 * one of them. The values under a tracking switch are compared as typed — turning
 * a method off sends only the switch, and the saved schedule stays on the record
 * for when it is turned back on.
 */
export const diffMaintenanceEditValues = (
  m: MaintenanceRead,
  values: MaintenanceEditFormValues,
): MaintenanceUpdate => {
  const source = toMaintenanceEditFormValues(m);
  const patch: MaintenanceUpdate = {};

  if (values.title.trim() !== source.title) patch.title = values.title.trim();
  if (values.note !== source.note) patch.note = orNull(values.note);
  if (values.assignee_uuid !== source.assignee_uuid) {
    patch.assignee_uuid = orNull(values.assignee_uuid);
  }
  if (values.procedure_category_uuid !== source.procedure_category_uuid) {
    patch.procedure_category_uuid = orNull(values.procedure_category_uuid);
  }
  if (values.procedure_uuid !== source.procedure_uuid) {
    patch.procedure_uuid = orNull(values.procedure_uuid);
  }
  if (values.is_recurring !== source.is_recurring) patch.is_recurring = values.is_recurring;
  if (values.is_active !== source.is_active) patch.is_active = values.is_active;

  if (values.unit_type !== source.unit_type || values.unit_uuid !== source.unit_uuid) {
    patch.truck_uuid = values.unit_type === "truck" ? orNull(values.unit_uuid) : null;
    patch.trailer_uuid = values.unit_type === "trailer" ? orNull(values.unit_uuid) : null;
  }

  if (values.track_by_date !== source.track_by_date) patch.track_by_date = values.track_by_date;
  if (values.track_by_date) {
    if (values.next_due_date !== source.next_due_date) {
      patch.next_due_date = orNull(values.next_due_date);
    }
    if (values.date_interval_days.trim() !== source.date_interval_days) {
      patch.date_interval_days = orNumber(values.date_interval_days);
    }
    if (values.date_advance_notice_days.trim() !== source.date_advance_notice_days) {
      patch.date_advance_notice_days = orNumber(values.date_advance_notice_days);
    }
  }

  if (values.track_by_miles !== source.track_by_miles) patch.track_by_miles = values.track_by_miles;
  if (values.track_by_miles) {
    if (values.next_due_miles.trim() !== source.next_due_miles) {
      patch.next_due_miles = orNumber(values.next_due_miles);
    }
    if (values.odometer_interval_miles.trim() !== source.odometer_interval_miles) {
      patch.odometer_interval_miles = orNumber(values.odometer_interval_miles);
    }
    if (values.miles_advance_notice.trim() !== source.miles_advance_notice) {
      patch.miles_advance_notice = orNumber(values.miles_advance_notice);
    }
  }

  return patch;
};

/** Nothing to PATCH — Save just leaves edit mode. */
export const isEmptyMaintenancePatch = (patch: MaintenanceUpdate): boolean =>
  Object.keys(patch).length === 0;
