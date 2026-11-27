"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  mapRecurringChargeToRow,
  recurringChargesApi,
  recurringChargesKeys,
} from "@/features/accounting/recurring-charges";
import { fetchAllPages, MAX_PAGE_LIMIT } from "@/shared/api/pagination";
import { accountingApV2RecurringChargesQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-recurring-charges/accounting-—-ap-v2-recurring-charges";
import { supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

export type FinanceVehicleKind = "truck" | "trailer";

/** Runaway guard on the drain below — far past any vehicle's real charge count. */
const SCAN_MAX_PAGES = 10;

/**
 * Every recurring charge targeting this vehicle.
 *
 * Mirrors `useVehicleClaimsQuery`: the scoping (`truck.uuid` / `trailer.uuid`)
 * is gated on `query-config`, since the filterable set is runtime-only. When
 * the server doesn't support it the read drains the company's whole list
 * instead and the client-side filter below still narrows it to this
 * vehicle — an unsupported filter degrades to a slower correct list, never to
 * another vehicle's rows.
 */
export function useVehicleRecurringChargesQuery(
  vehicle: FinanceVehicleKind,
  vehicleUuid: string | undefined,
) {
  const scopeKey = useScopeKey();
  const filterField = `${vehicle}.uuid`;

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "recurring-charges",
    accountingApV2RecurringChargesQueryConfig,
  );
  const scopedByServer = Boolean(vehicleUuid) && supportsFilter(queryConfig, filterField, "$eq");

  const query = useQuery({
    queryKey: recurringChargesKeys.list(scopeKey, {
      _scan: `${vehicle}-recurring-charges`,
      [vehicle]: scopedByServer ? vehicleUuid : "all",
    }),
    queryFn: () =>
      fetchAllPages(
        ({ page, limit }) =>
          recurringChargesApi
            .list({
              page,
              limit,
              filters: scopedByServer
                ? JSON.stringify({ [filterField]: { $eq: vehicleUuid } })
                : undefined,
            })
            .then((res) => ({ items: res.items ?? [], meta: res.meta })),
        { limit: MAX_PAGE_LIMIT, maxPages: SCAN_MAX_PAGES },
      ),
    enabled: Boolean(vehicleUuid) && !isConfigLoading,
  });

  const rows = useMemo(
    () =>
      (query.data ?? [])
        .map(mapRecurringChargeToRow)
        .filter((row) => (vehicle === "truck" ? row.truck_uuid : row.trailer_uuid) === vehicleUuid),
    [query.data, vehicle, vehicleUuid],
  );

  return { ...query, rows, isLoading: query.isLoading || isConfigLoading };
}
