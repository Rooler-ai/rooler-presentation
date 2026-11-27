import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages, MAX_PAGE_LIMIT } from "@/shared/api/pagination";
import {
  inspectionsInspectionsQueryConfig,
  inspectionsListInspections,
} from "@/shared/api/generated/inspections/inspections";
import { supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

import { inspectionsKeys } from "../api/query-keys";
import { mapInspectionToRow, type InspectionRow } from "../model";

/** Which vehicle seat of an inspection to scope by. */
export type InspectionVehicle = "truck" | "trailer";

/** Runaway guard on the drain below — 2 000 inspections is far past any tenant today. */
const INSPECTIONS_SCAN_MAX_PAGES = 20;

/**
 * Every inspection on this vehicle.
 *
 * Filtered server-side and drained so a vehicle detail page's Inspections tab
 * can sum its KPI figures over a complete list — same shape as
 * `useDriverInspectionsQuery`, minus the two-seat union: an inspection names one
 * truck and one trailer, each its own single seat. The filterable set is
 * runtime-only, so the scoping is gated on `query-config`; without it the read
 * falls back to the company list and the client-side seat check below still
 * narrows it to this vehicle.
 */
export const useVehicleInspectionsQuery = (
  vehicle: InspectionVehicle,
  vehicleUuid: string | undefined,
) => {
  const scopeKey = useScopeKey();

  // Querykit path for the inspection → vehicle relation.
  const filterField = `${vehicle}.uuid`;

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "inspections",
    inspectionsInspectionsQueryConfig,
  );
  const scopedByServer = Boolean(vehicleUuid) && supportsFilter(queryConfig, filterField, "$eq");

  const query = useQuery({
    queryKey: inspectionsKeys.list(scopeKey, {
      _scan: `${vehicle}-inspections`,
      [vehicle]: scopedByServer ? vehicleUuid : "all",
    }),
    queryFn: () =>
      fetchAllPages(
        ({ page, limit }) =>
          inspectionsListInspections({
            page,
            limit,
            sort: "created_at:desc",
            filters: scopedByServer
              ? JSON.stringify({ [filterField]: { $eq: vehicleUuid } })
              : undefined,
          }).then((res) => ({ items: res.items ?? [], meta: res.meta })),
        { limit: MAX_PAGE_LIMIT, maxPages: INSPECTIONS_SCAN_MAX_PAGES },
      ),
    enabled: Boolean(scopeKey && vehicleUuid) && !isConfigLoading,
  });

  const rows = useMemo<InspectionRow[]>(
    () =>
      (query.data ?? [])
        .filter((inspection) => inspection[vehicle]?.uuid === vehicleUuid)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(mapInspectionToRow),
    [query.data, vehicle, vehicleUuid],
  );

  return { ...query, rows, isLoading: query.isLoading || isConfigLoading };
};

/** Every inspection naming this truck. */
export const useTruckInspectionsQuery = (truckUuid: string | undefined) =>
  useVehicleInspectionsQuery("truck", truckUuid);

/** Every inspection naming this trailer. */
export const useTrailerInspectionsQuery = (trailerUuid: string | undefined) =>
  useVehicleInspectionsQuery("trailer", trailerUuid);
