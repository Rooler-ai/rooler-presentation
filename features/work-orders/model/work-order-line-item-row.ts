import { formatWoDate, formatWoDateTime, formatWoMoney } from "../lib/formatters";
import { getWorkOrderTypeLabel } from "./status-config";
import type { WorkOrderLineItemListRead } from "./types";
import { capitalize } from "@/shared/lib/format";

const humanize = (value: string): string =>
  value
    .split("_")
    .map((word) => capitalize(word))
    .join(" ");

/**
 * One row of the WO Line Items table — a single part or labor line with the
 * parent work order's context beside it.
 *
 * Quantities stay unformatted-but-trimmed rather than money-formatted: 2.5
 * hours is not "$2.50", and the endpoint sends every number as a decimal
 * string.
 */
export interface WorkOrderLineItemRow {
  id: string;
  uuid: string;
  /** Parent WO — the row's link target, never rendered on its own. */
  workOrderUuid: string;
  workOrderNumber: string;
  /** Raw status value — the cell derives label/color via status-config. */
  workOrderStatus: string;
  workOrderTypeLabel: string;
  taskName: string;
  /** Raw `part` / `labor` — the cell labels it. */
  lineKind: string;
  lineKindLabel: string;
  partsCost: string;
  partsQty: string;
  laborCost: string;
  laborHours: string;
  totalAmount: string;
  note: string;
  truckNumber: string;
  trailerNumber: string;
  driverName: string;
  vendorName: string;
  scheduledOn: string;
  dueDate: string;
  createdAt: string;
}

/** Decimal string → trimmed number for display ("2.500" → "2.5", "" → "—"). */
const formatQuantity = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : value;
};

export function mapApiLineItemToRow(item: WorkOrderLineItemListRead): WorkOrderLineItemRow {
  return {
    id: item.uuid,
    uuid: item.uuid,
    workOrderUuid: item.work_order_uuid,
    workOrderNumber: item.work_order_number || "—",
    workOrderStatus: item.work_order_status,
    workOrderTypeLabel: getWorkOrderTypeLabel(item.work_order_type),
    taskName: item.task_name || "—",
    lineKind: item.line_kind ?? "",
    lineKindLabel: item.line_kind ? humanize(item.line_kind) : "—",
    partsCost: formatWoMoney(item.parts_cost),
    partsQty: formatQuantity(item.parts_qty),
    laborCost: formatWoMoney(item.labor_cost),
    laborHours: formatQuantity(item.labor_hours),
    totalAmount: formatWoMoney(item.total_amount),
    note: item.note || "—",
    truckNumber: item.truck?.truck_number || "—",
    trailerNumber: item.trailer?.trailer_number || "—",
    // The parent's PRIMARY driver, as `WorkOrderRead.driver` reports it. The
    // `work_order.driver.uuid` filter spans both crew slots, so a team-driven
    // line is still found from the co-driver's name — it just isn't shown.
    driverName: item.driver?.full_name || "—",
    vendorName: item.vendor?.name || "—",
    scheduledOn: formatWoDate(item.scheduled_on),
    dueDate: formatWoDate(item.due_date),
    createdAt: formatWoDateTime(item.created_at),
  };
}
