"use client";

import { useMemo } from "react";

import { getMaintenanceColumns, useInfiniteMaintenanceQuery } from "@/features/fleet-maintenance";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { DataGridTable } from "@/shared/ui";

/** The compact section shows the schedule, not the fleet-wide context. */
const COLUMN_IDS = new Set([
  "number",
  "title",
  "procedureName",
  "nextDueDate",
  "daysUntilDue",
  "displayStatus",
  "lastServiceDate",
]);

export type VehicleMaintenanceTableProps = {
  /** Which side of the maintenance record this vehicle sits on. */
  vehicle: "truck" | "trailer";
  vehicleUuid: string;
};

/**
 * The vehicle's maintenance schedule (Figma 1884:149923) — the fleet
 * maintenance list scoped by `truck.uuid` or `trailer.uuid`, stripped to a bare
 * table under the section title; rows open the record's detail page.
 *
 * A maintenance record holds one or the other (the detail sidebar clears the
 * opposite when either is picked), so the two scopes never overlap.
 */
export function VehicleMaintenanceTable({ vehicle, vehicleUuid }: VehicleMaintenanceTableProps) {
  // Rows open the record's own page; `?from=` brings its back arrow back to
  // this vehicle's Maintenance tab.
  const { onOpenMaintenance } = useEntityDetailUrlOpeners();

  const { rows, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteMaintenanceQuery({
      filters: JSON.stringify({ [`${vehicle}.uuid`]: { $eq: vehicleUuid } }),
      sort: "next_due_date:asc",
    });

  const columns = useMemo(
    () =>
      getMaintenanceColumns({
        // The actions column is filtered out below — no writes from this table.
        canUpdate: false,
        onOpen: onOpenMaintenance,
        onComplete: () => {},
        onToggleArchive: () => {},
      }).filter((column) => COLUMN_IDS.has(String(column.id))),
    [onOpenMaintenance],
  );

  return (
    <DataGridTable
      tableId={`${vehicle}-maintenance`}
      columns={columns}
      data={rows}
      getRowId={(row) => row.id}
      isLoading={isLoading}
      fetchNextPage={() => void fetchNextPage()}
      hasNextPage={Boolean(hasNextPage)}
      isFetchingNextPage={isFetchingNextPage}
      autoHeight
      virtualized={false}
      hideTableViewSettings
      compactLayout
      // Bare table under the section title (Figma 1859:149397) — no toolbar
      // row, bordered cells like the design's grid.
      renderToolbar={() => null}
      onRowClick={(row) => onOpenMaintenance(row.id)}
    />
  );
}
