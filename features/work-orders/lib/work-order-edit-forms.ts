/**
 * Record ⇄ form-values mapper and Save-time diff builder for the work order
 * detail page's edit mode — same convention as the truck detail page's
 * `features/trucks/lib/truck-edit-forms.ts`: Save only sends fields that
 * actually changed, merged into one `WorkOrderUpdate` PATCH.
 */

import type {
  EditWorkOrderAssignmentFormValues,
  EditWorkOrderBillingFormValues,
  EditWorkOrderGeneralFormValues,
  EditWorkOrderLocationFormValues,
} from "@/shared/schemas";

import type {
  WorkOrderPaymentType,
  WorkOrderPriority,
  WorkOrderRead,
  WorkOrderStatus,
  WorkOrderType,
  WorkOrderUpdate,
} from "../model/types";

const orNull = (value: string): string | null => (value === "" ? null : value);

/** `""` ⇄ null-ish source comparison: both empty means unchanged. */
const changed = (current: string | null | undefined, next: string) => (current ?? "") !== next;

export const isEmptyPatch = (patch: object): boolean => Object.keys(patch).length === 0;

// ── Location (the shop pin only — where the issue is lives on General) ──────

export const toWorkOrderLocationFormValues = (
  wo: WorkOrderRead,
): EditWorkOrderLocationFormValues => ({
  latitude: wo.latitude == null ? "" : String(wo.latitude),
  longitude: wo.longitude == null ? "" : String(wo.longitude),
});

export const diffWorkOrderLocationValues = (
  wo: WorkOrderRead,
  values: EditWorkOrderLocationFormValues,
): WorkOrderUpdate => {
  const source = toWorkOrderLocationFormValues(wo);
  const patch: WorkOrderUpdate = {};
  if (values.latitude !== source.latitude) {
    patch.latitude = values.latitude === "" ? null : Number(values.latitude);
  }
  if (values.longitude !== source.longitude) {
    patch.longitude = values.longitude === "" ? null : Number(values.longitude);
  }
  return patch;
};

// ── Assignment (truck / trailer / driver / assignee, dates, check-in/out, odometer) ──

export const toWorkOrderAssignmentFormValues = (
  wo: WorkOrderRead,
): EditWorkOrderAssignmentFormValues => ({
  truck_uuid: wo.truck?.uuid ?? "",
  trailer_uuid: wo.trailer?.uuid ?? "",
  driver_uuid: wo.driver?.uuid ?? "",
  secondary_driver_uuid: wo.secondary_driver?.uuid ?? "",
  assignee_uuid: wo.assignee?.uuid ?? "",
  scheduled_on: wo.scheduled_on?.slice(0, 10) ?? "",
  due_date: wo.due_date?.slice(0, 10) ?? "",
  checked_in_at: wo.checked_in_at?.slice(0, 16) ?? "",
  checked_out_at: wo.checked_out_at?.slice(0, 16) ?? "",
  odometer: wo.odometer == null ? "" : String(wo.odometer),
});

export const diffWorkOrderAssignmentValues = (
  wo: WorkOrderRead,
  values: EditWorkOrderAssignmentFormValues,
): WorkOrderUpdate => {
  const source = toWorkOrderAssignmentFormValues(wo);
  const patch: WorkOrderUpdate = {};
  if (values.truck_uuid !== source.truck_uuid) patch.truck_uuid = values.truck_uuid || null;
  if (values.trailer_uuid !== source.trailer_uuid) patch.trailer_uuid = values.trailer_uuid || null;
  if (values.driver_uuid !== source.driver_uuid) patch.driver_uuid = values.driver_uuid || null;
  if (values.secondary_driver_uuid !== source.secondary_driver_uuid) {
    patch.secondary_driver_uuid = values.secondary_driver_uuid || null;
  }
  if (values.assignee_uuid !== source.assignee_uuid) {
    patch.assignee_uuid = values.assignee_uuid || null;
  }
  if (values.scheduled_on !== source.scheduled_on) patch.scheduled_on = orNull(values.scheduled_on);
  if (values.due_date !== source.due_date) patch.due_date = orNull(values.due_date);
  if (values.checked_in_at !== source.checked_in_at) {
    patch.checked_in_at = orNull(values.checked_in_at);
  }
  if (values.checked_out_at !== source.checked_out_at) {
    patch.checked_out_at = orNull(values.checked_out_at);
  }
  if (values.odometer !== source.odometer) {
    patch.odometer = values.odometer === "" ? null : Number(values.odometer);
  }
  return patch;
};

// ── Billing (vendor, payment identifiers — Bill/In Statement/totals are read-only) ──

export const toWorkOrderBillingFormValues = (
  wo: WorkOrderRead,
): EditWorkOrderBillingFormValues => ({
  vendor_uuid: wo.vendor?.uuid ?? "",
  payment_type: wo.payment_type ?? "",
  invoice_id: wo.invoice_id ?? "",
  reference_number: wo.reference_number ?? "",
});

export const diffWorkOrderBillingValues = (
  wo: WorkOrderRead,
  values: EditWorkOrderBillingFormValues,
): WorkOrderUpdate => {
  const source = toWorkOrderBillingFormValues(wo);
  const patch: WorkOrderUpdate = {};
  if (values.vendor_uuid !== source.vendor_uuid) patch.vendor_uuid = values.vendor_uuid || null;
  if (values.payment_type !== source.payment_type) {
    patch.payment_type = values.payment_type ? (values.payment_type as WorkOrderPaymentType) : null;
  }
  if (changed(wo.invoice_id, values.invoice_id)) patch.invoice_id = orNull(values.invoice_id);
  if (changed(wo.reference_number, values.reference_number)) {
    patch.reference_number = orNull(values.reference_number);
  }
  return patch;
};

// ── General (WO number / status / priority / type / category / procedure / issue location — the aside card) ──

/**
 * `procedure_category_uuid` only scopes the procedure picker — it isn't a
 * real field on `WorkOrderUpdate`, so the diff below never sends it.
 */
export const toWorkOrderGeneralFormValues = (
  wo: WorkOrderRead,
): EditWorkOrderGeneralFormValues => ({
  work_order_number: wo.work_order_number ?? "",
  status: wo.status ?? "",
  priority: wo.priority ?? "",
  work_order_type: wo.work_order_type ?? "",
  procedure_category_uuid: wo.procedure?.category?.uuid ?? "",
  procedure_uuid: wo.procedure?.uuid ?? "",
  site_uuid: wo.site?.uuid ?? "",
  location: wo.location ?? "",
});

export const diffWorkOrderGeneralValues = (
  wo: WorkOrderRead,
  values: EditWorkOrderGeneralFormValues,
): WorkOrderUpdate => {
  const source = toWorkOrderGeneralFormValues(wo);
  const patch: WorkOrderUpdate = {};
  if (values.work_order_number !== source.work_order_number) {
    patch.work_order_number = orNull(values.work_order_number);
  }
  if (values.status !== "" && values.status !== source.status) {
    patch.status = values.status as WorkOrderStatus;
  }
  if (values.priority !== source.priority) {
    patch.priority = values.priority ? (values.priority as WorkOrderPriority) : null;
  }
  if (values.work_order_type !== source.work_order_type) {
    patch.work_order_type = values.work_order_type
      ? (values.work_order_type as WorkOrderType)
      : null;
  }
  if (values.procedure_uuid !== source.procedure_uuid) {
    patch.procedure_uuid = values.procedure_uuid || null;
  }
  if (values.site_uuid !== source.site_uuid) patch.site_uuid = values.site_uuid || null;
  if (values.location !== source.location) patch.location = orNull(values.location);
  return patch;
};
