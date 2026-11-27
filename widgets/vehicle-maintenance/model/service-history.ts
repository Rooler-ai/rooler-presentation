import type { VehicleMaintenanceAnalyticsRead } from "@/shared/api/generated/models";

import type { ServiceHistoryEntry } from "./vehicle-maintenance-mocks";
import { capitalize } from "@/shared/lib/format";

/** Title a work order by its number, falling back to its type, then its uuid. */
const workOrderTitle = (record: VehicleMaintenanceAnalyticsRead["work_orders"][number]): string => {
  if (record.work_order_number) return record.work_order_number;
  if (record.work_order_type) {
    // `preventive_maintenance` → `Preventive maintenance`.
    const words = record.work_order_type.replace(/_/g, " ");
    return capitalize(words);
  }
  return `Work order ${record.uuid.split("-")[0]?.toUpperCase()}`;
};

/**
 * `/fleet/maintenance-analytics` → the rail's cards, newest first.
 *
 * Two independent lists come back — a work order is only tied to a maintenance
 * item when someone attached it by hand, so they are concatenated rather than
 * joined. Costs live on work orders only; a maintenance completion carries the
 * odometer instead, so its card shows no figure.
 *
 * Neither list reports where the service happened, so entries carry no
 * `location` or `coordinates` and the rail renders without its map. BAC-313
 * asks for `location` / `latitude` / `longitude` on both row types; when they
 * land, set them here and the rail lights its map on its own — it already
 * renders both conditionally.
 */
export const toServiceHistoryEntries = (
  data: VehicleMaintenanceAnalyticsRead | undefined,
): ServiceHistoryEntry[] => {
  if (!data) return [];

  const fromWorkOrders: ServiceHistoryEntry[] = data.work_orders.map((record) => ({
    id: `wo-${record.uuid}`,
    title: workOrderTitle(record),
    cost: Number.isFinite(Number(record.total_cost)) ? Number(record.total_cost) : null,
    checkIn: record.created_at,
    // Best-effort per the API: `done_at` is the order's `updated_at` while
    // completed, so an open order simply has none.
    checkOut: record.done_at ?? null,
  }));

  const fromMaintenance: ServiceHistoryEntry[] = data.maintenance_records.map((record) => ({
    id: `mx-${record.record_uuid}`,
    title: record.title || `Maintenance #${record.maintenance_number ?? ""}`.trim(),
    cost: null,
    checkIn: record.completed_at,
    checkOut: record.completed_at,
  }));

  return [...fromWorkOrders, ...fromMaintenance].sort((a, b) => b.checkIn.localeCompare(a.checkIn));
};
