import type { AccountingSyncState } from "@/entities/accounting-sync";
import { formatMiles } from "@/shared/lib/format";

import { formatWoDate, formatWoDateTime, formatWoMoney } from "../lib/formatters";
import { getPaymentTypeLabel, getWorkOrderTypeLabel } from "./status-config";
import type { CompanySummary, WorkOrderRead } from "./types";

/**
 * One row of the Work Orders table (display-shaped, names hydrated by the API).
 *
 * Every field `WorkOrderRead` carries that a list can show has a column — the
 * grid's own settings menu is where a user narrows it down, and that choice
 * persists per table. What's deliberately left out: `line_items` (the WO Line
 * Items tab's subject, BAC-329), the raw `*_id` integers and `meta`, and the
 * tax/fee *configuration* (`tax_is_percent`, `tax_value` …) — the computed
 * `tax_amount` / `fee_amount` are the numbers worth reading in a list.
 */
export interface WorkOrderRow {
  id: string;
  uuid: string;
  workOrderNumber: string;
  /** The owning company — the Company column under a several-company selection. */
  company: CompanySummary | null;
  typeLabel: string;
  /** Raw status value — the cell derives label/color via status-config. */
  status: string;
  vendorName: string;
  truckNumber: string;
  trailerNumber: string;
  driverName: string;
  secondaryDriverName: string;
  assigneeName: string;
  procedureName: string;
  location: string;
  odometer: string;
  invoiceId: string;
  referenceNumber: string;
  paymentMethod: string;
  billReference: string;
  totalParts: string;
  totalLabor: string;
  subtotal: string;
  taxAmount: string;
  feeAmount: string;
  totalCost: string;
  /** Raw priority value — the cell derives label/color via status-config. */
  priority: string;
  /** Raw payment status — likewise. Not `payment_type`, which is the method. */
  paymentStatus: string;
  scheduledOn: string;
  dueDate: string;
  completedAt: string;
  checkedInAt: string;
  checkedOutAt: string;
  approvedAt: string;
  approvedByName: string;
  createdAt: string;
  updatedAt: string;
  isApproved: boolean;
  /** Attachments on the work order; 0 draws no indicator. */
  filesCount: number;
  /** Where it stands in the company's accounting system; `null` = never synced. */
  accountingSync: AccountingSyncState | null;
}

export function mapApiWorkOrderToRow(wo: WorkOrderRead): WorkOrderRow {
  return {
    id: wo.uuid,
    uuid: wo.uuid,
    workOrderNumber: wo.work_order_number || "—",
    company: wo.company ?? null,
    typeLabel: getWorkOrderTypeLabel(wo.work_order_type),
    status: wo.status,
    vendorName: wo.vendor?.name || "—",
    truckNumber: wo.truck?.truck_number || "—",
    trailerNumber: wo.trailer?.trailer_number || "—",
    driverName: wo.driver?.full_name || "—",
    secondaryDriverName: wo.secondary_driver?.full_name || "—",
    assigneeName: wo.assignee?.full_name || "—",
    procedureName: wo.procedure?.name || "—",
    location: wo.location || "—",
    // Miles at the time of service, not a running total — `formatMiles` keeps
    // it in the same "1,234 mi" shape the truck screens use.
    odometer: wo.odometer === null || wo.odometer === undefined ? "—" : formatMiles(wo.odometer),
    invoiceId: wo.invoice_id || "—",
    referenceNumber: wo.reference_number || "—",
    // How it is/was paid (check, ACH, fleet card …) — the method, not whether
    // the money moved. There is no payment *status* on the API yet.
    paymentMethod: getPaymentTypeLabel(wo.payment_type),
    billReference: wo.bill?.reference_number || "—",
    totalParts: formatWoMoney(wo.total_parts),
    totalLabor: formatWoMoney(wo.total_labor),
    subtotal: formatWoMoney(wo.subtotal),
    taxAmount: formatWoMoney(wo.tax_amount),
    feeAmount: formatWoMoney(wo.fee_amount),
    totalCost: formatWoMoney(wo.total_cost),
    /* `priority` is nullable — historical work orders were never classified,
       and inventing a severity for them would make the filter lie. */
    priority: wo.priority ?? "",
    paymentStatus: wo.payment_status ?? "",
    scheduledOn: formatWoDate(wo.scheduled_on),
    dueDate: formatWoDate(wo.due_date),
    completedAt: formatWoDateTime(wo.completed_at),
    checkedInAt: formatWoDateTime(wo.checked_in_at),
    checkedOutAt: formatWoDateTime(wo.checked_out_at),
    approvedAt: formatWoDateTime(wo.approved_at),
    approvedByName: wo.approved_by?.full_name || "—",
    createdAt: formatWoDateTime(wo.created_at),
    updatedAt: formatWoDateTime(wo.updated_at),
    isApproved: wo.is_approved,
    filesCount: wo.files_count ?? 0,
    accountingSync: wo.accounting_sync ?? null,
  };
}
