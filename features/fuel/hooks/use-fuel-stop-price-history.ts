"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fuelApi } from "../api/fuel";
import { fuelKeys } from "../api/query-keys";
import { monthBounds, type PriceHistoryMonth } from "../lib/price-history";

/**
 * Price observations for one stop within one calendar month (Statistics Fuel).
 * The history is append-only and a month holds at most one import/edit per
 * day in practice, so a single 200-item page covers any month.
 */
export function useFuelStopPriceHistoryQuery(uuid: string | null, month: PriceHistoryMonth) {
  const scopeKey = useScopeKey();
  const { startDate, endDate } = monthBounds(month);

  return useQuery({
    queryKey: fuelKeys.sub(scopeKey, "price-history", uuid ?? "none", startDate),
    queryFn: () =>
      fuelApi.listPriceHistory(uuid as string, {
        start_date: startDate,
        end_date: endDate,
        sort: "created_at:asc",
        limit: 200,
      }),
    enabled: Boolean(uuid),
  });
}
