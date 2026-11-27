import {
  LineItemKind,
  WorkOrderPaymentStatus,
  WorkOrderPaymentTypeEnum,
  WorkOrderPriority,
  WorkOrderStatus,
  WorkOrderType,
} from "./types";
import { capitalize } from "@/shared/lib/format";

export interface StatusConfigEntry {
  value: string;
  label: string;
  color: string;
}

/**
 * Status pill colors/labels — single source for the table cell + filters.
 * Palette mirrors the AP status configs (Tailwind -600 hexes).
 */
export const WORK_ORDER_STATUS_CONFIG: readonly StatusConfigEntry[] = [
  { value: WorkOrderStatus.draft, label: "Draft", color: "#64748b" },
  { value: WorkOrderStatus.open, label: "Open", color: "#2563eb" },
  { value: WorkOrderStatus.in_progress, label: "In Progress", color: "#d97706" },
  { value: WorkOrderStatus.on_hold, label: "On Hold", color: "#ca8a04" },
  { value: WorkOrderStatus.completed, label: "Completed", color: "#059669" },
  { value: WorkOrderStatus.cancelled, label: "Cancelled", color: "#dc2626" },
] as const;

const humanize = (value: string): string =>
  value
    .split("_")
    .map((w) => capitalize(w))
    .join(" ");

export const WORK_ORDER_TYPE_OPTIONS = Object.values(WorkOrderType).map((value) => ({
  value,
  label: value === "preventive_maintenance" ? "Preventive Maintenance" : humanize(value),
}));

export const PAYMENT_TYPE_OPTIONS = Object.values(WorkOrderPaymentTypeEnum).map((value) => ({
  value,
  label: value === "ach" ? "ACH" : humanize(value),
}));

export const LINE_ITEM_KIND_OPTIONS = Object.values(LineItemKind).map((value) => ({
  value,
  label: humanize(value),
}));

export const getWorkOrderStatusInfo = (status: string): { color: string; label: string } => {
  const hit = WORK_ORDER_STATUS_CONFIG.find((s) => s.value === status);
  return hit
    ? { color: hit.color, label: hit.label }
    : { color: "#6b7280", label: humanize(status) };
};

export const getWorkOrderTypeLabel = (value: string | null | undefined): string =>
  value ? (WORK_ORDER_TYPE_OPTIONS.find((o) => o.value === value)?.label ?? humanize(value)) : "—";

export const getPaymentTypeLabel = (value: string | null | undefined): string =>
  value ? (PAYMENT_TYPE_OPTIONS.find((o) => o.value === value)?.label ?? humanize(value)) : "—";

/**
 * Priority pills (BAC-330). Ordered low → critical, which is also the order the
 * filter panel lists them in; the table's sort is the endpoint's, not this
 * array's. Palette follows the status config — Tailwind -600 hexes.
 */
export const WORK_ORDER_PRIORITY_CONFIG: readonly StatusConfigEntry[] = [
  { value: WorkOrderPriority.low, label: "Low", color: "#64748b" },
  { value: WorkOrderPriority.medium, label: "Medium", color: "#2563eb" },
  { value: WorkOrderPriority.high, label: "High", color: "#d97706" },
  { value: WorkOrderPriority.critical, label: "Critical", color: "#dc2626" },
] as const;

/** Where the money stands — not `payment_type`, which is how it's paid. */
export const WORK_ORDER_PAYMENT_STATUS_CONFIG: readonly StatusConfigEntry[] = [
  { value: WorkOrderPaymentStatus.unpaid, label: "Unpaid", color: "#dc2626" },
  { value: WorkOrderPaymentStatus.pending, label: "Pending", color: "#d97706" },
  { value: WorkOrderPaymentStatus.paid, label: "Paid", color: "#059669" },
] as const;

/** Config lookup shared by the table cell and the filter panel; null → no pill. */
const entryFor = (
  config: readonly StatusConfigEntry[],
  value: string | null | undefined,
): StatusConfigEntry | null =>
  value
    ? (config.find((entry) => entry.value === value) ?? {
        value,
        label: humanize(value),
        color: "#6b7280",
      })
    : null;

export const getWorkOrderPaymentStatusInfo = (value: string | null | undefined) =>
  entryFor(WORK_ORDER_PAYMENT_STATUS_CONFIG, value);
