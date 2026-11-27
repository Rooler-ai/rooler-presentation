"use client";

import { useTruckServiceHistoryQuery } from "../hooks/use-truck-service-history";
import { VehicleMaintenanceTab } from "./vehicle-maintenance-tab";

export type TruckMaintenanceTabProps = {
  truckUuid: string;
};

/**
 * The Maintenance tab bound to a truck.
 *
 * The rail reads the dedicated BAC-313 endpoint
 * (`GET /trucks/{uuid}/service-history`) rather than the trailer's
 * `/fleet/maintenance-analytics`: it is the one that reports the shop, its
 * coordinates (the rail's map) and the check-in/check-out window.
 */
export function TruckMaintenanceTab({ truckUuid }: TruckMaintenanceTabProps) {
  const { entries, isLoading, isError } = useTruckServiceHistoryQuery(truckUuid);

  return (
    <VehicleMaintenanceTab
      vehicle="truck"
      vehicleUuid={truckUuid}
      serviceHistory={{ entries, isLoading, isError }}
    />
  );
}
