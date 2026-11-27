"use client";

import { useServiceHistoryQuery } from "../hooks/use-service-history-query";
import { VehicleMaintenanceTab } from "./vehicle-maintenance-tab";

export type TrailerMaintenanceTabProps = {
  trailerUuid: string;
};

/**
 * The Maintenance tab bound to a trailer (Figma 2044:165889).
 *
 * The service-history rail reads `/fleet/maintenance-analytics` — real work
 * orders and maintenance completions — and renders without the design's map,
 * because that endpoint reports no shop location and there is nothing to pin.
 *
 * The truck does better: BAC-313 gave it a dedicated
 * `GET /trucks/{uuid}/service-history` carrying the shop and its coordinates.
 * There is no trailer twin yet. When one lands, point this at it and the map
 * lights up on its own — the rail already renders it whenever entries carry
 * coordinates.
 */
export function TrailerMaintenanceTab({ trailerUuid }: TrailerMaintenanceTabProps) {
  const { entries, isLoading, isError } = useServiceHistoryQuery("trailer", trailerUuid);

  return (
    <VehicleMaintenanceTab
      vehicle="trailer"
      vehicleUuid={trailerUuid}
      serviceHistory={{ entries, isLoading, isError }}
    />
  );
}
