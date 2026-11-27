"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { getWorkOrderTypeLabel } from "@/features/work-orders";
import { maintenanceAnalyticsKeys } from "@/shared/api/vehicle-service-keys";
import { fleetMaintenanceAnalyticsGetVehicleMaintenanceAnalytics } from "@/shared/api/generated/fleet-maintenance-analytics/fleet-maintenance-analytics";
import { monthWindows } from "@/shared/lib/analytics-windows";
import { toIsoDate } from "@/shared/lib/format";

/** One dated service completion to pin on the Daily miles chart. */
export interface VehicleServiceEvent {
  /** ISO `YYYY-MM-DD` the service finished on. */
  date: string;
  /** Colors the chart marker: work order = red, maintenance = orange. */
  kind: "workOrder" | "maintenance";
  title: string;
  cost: number | null;
}

/**
 * The vehicle's completed work orders + maintenance records of the current
 * month (`GET /fleet/maintenance-analytics`), merged into flat dated events
 * for the chart markers. Work orders without a `done_at` (a best-effort
 * field — `updated_at` of completed orders) can't be dated and are dropped.
 */
export function useVehicleServiceEventsQuery(vehicle: "truck" | "trailer", vehicleUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...maintenanceAnalyticsKeys.vehicle(scopeKey, vehicle, vehicleUuid), "events"],
    queryFn: async (): Promise<VehicleServiceEvent[]> => {
      const { work_orders, maintenance_records } =
        await fleetMaintenanceAnalyticsGetVehicleMaintenanceAnalytics({
          vehicle_type: vehicle,
          vehicle_id: vehicleUuid,
          ...monthWindows().current,
        });

      const workOrderEvents = work_orders.flatMap<VehicleServiceEvent>((order) => {
        if (!order.done_at) return [];
        const cost = Number(order.total_cost);
        const title = [
          order.work_order_number,
          order.work_order_type ? getWorkOrderTypeLabel(order.work_order_type) : null,
        ]
          .filter(Boolean)
          .join(" · ");
        return {
          // A real instant — take its LOCAL calendar date, or a late-evening
          // visit drifts onto the next day's (or month's) marker.
          date: toIsoDate(new Date(order.done_at)),
          kind: "workOrder" as const,
          title: title || "Work order",
          // 0.00 is a real zero (a WO with no priced lines) — the rail shows
          // "$0" for it too; null stays "no work order at all".
          cost: Number.isFinite(cost) ? cost : null,
        };
      });

      const maintenanceEvents = maintenance_records.map<VehicleServiceEvent>((record) => ({
        // A calendar date at midnight UTC — slice it as-is; converting to
        // local time would shift it back a day anywhere west of UTC.
        date: record.completed_at.slice(0, 10),
        kind: "maintenance" as const,
        title:
          record.title ||
          (record.maintenance_number != null
            ? `Maintenance #${record.maintenance_number}`
            : "Maintenance"),
        cost: null,
      }));

      return [...workOrderEvents, ...maintenanceEvents];
    },
    enabled: Boolean(vehicleUuid),
  });
}
