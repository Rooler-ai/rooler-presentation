import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPagesUnion, MAX_PAGE_LIMIT } from "@/shared/api/pagination";
import {
  inspectionsInspectionsQueryConfig,
  inspectionsListInspections,
} from "@/shared/api/generated/inspections/inspections";
import { supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

import { inspectionsKeys } from "../api/query-keys";
import { mapInspectionToRow, type InspectionRow } from "../model";

/**
 * Querykit paths for the inspection → driver relations — two seats, and the
 * `filters` envelope has no `$or`, so the driver's inspections are two reads
 * unioned. Runtime-only like their claims twins, hence the `query-config` check.
 */
const INSPECTION_DRIVER_FILTER_FIELDS = ["first_driver.uuid", "second_driver.uuid"] as const;

/** Runaway guard on the drain below — 2 000 inspections is far past any tenant today. */
const INSPECTIONS_SCAN_MAX_PAGES = 20;

/**
 * Every inspection naming this driver as first or second driver.
 *
 * One filtered read per seat, unioned by uuid and drained so the Safety tab's
 * KPI figures can sum a complete list — same shape (and same all-or-nothing seat
 * rule) as `useDriverClaimsQuery`.
 */
export const useDriverInspectionsQuery = (driverUuid: string | undefined) => {
  const scopeKey = useScopeKey();

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "inspections",
    inspectionsInspectionsQueryConfig,
  );
  const scopedByServer =
    Boolean(driverUuid) &&
    INSPECTION_DRIVER_FILTER_FIELDS.every((field) => supportsFilter(queryConfig, field, "$eq"));

  const query = useQuery({
    queryKey: inspectionsKeys.list(scopeKey, {
      _scan: "driver-inspections",
      driver: scopedByServer ? driverUuid : "all",
    }),
    queryFn: () => {
      const read =
        (filters?: string) =>
        ({ page, limit }: { page: number; limit: number }) =>
          inspectionsListInspections({
            page,
            limit,
            sort: "created_at:desc",
            filters,
          }).then((res) => ({ items: res.items ?? [], meta: res.meta }));

      const variants = scopedByServer
        ? INSPECTION_DRIVER_FILTER_FIELDS.map((field) =>
            read(JSON.stringify({ [field]: { $eq: driverUuid } })),
          )
        : [read()];

      return fetchAllPagesUnion(variants, (inspection) => inspection.uuid, {
        limit: MAX_PAGE_LIMIT,
        maxPages: INSPECTIONS_SCAN_MAX_PAGES,
      });
    },
    enabled: Boolean(scopeKey && driverUuid) && !isConfigLoading,
  });

  const rows = useMemo<InspectionRow[]>(
    () =>
      (query.data ?? [])
        .filter(
          (inspection) =>
            inspection.first_driver?.uuid === driverUuid ||
            inspection.second_driver?.uuid === driverUuid,
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(mapInspectionToRow),
    [query.data, driverUuid],
  );

  return { ...query, rows, isLoading: query.isLoading || isConfigLoading };
};
