"use client";

import { useQuery } from "@tanstack/react-query";

import {
  trucksGetTruckTelematics,
  trucksListTruckUtilization,
} from "@/shared/api/generated/trucks/trucks";
import { trailersGetTrailerTelematics } from "@/shared/api/generated/trailers/trailers";
import { useScopeKey } from "@/shared/tenancy";

/** Telematics is a live snapshot — keep it briefly fresh, refetch on focus. */
const STALE_MS = 30_000;

/** Latest telematics snapshot for a truck (`GET /trucks/{uuid}/telematics`). */
export function useTruckTelematics(truckUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: ["telematics", scopeKey, "truck", truckUuid],
    queryFn: () => trucksGetTruckTelematics(truckUuid!),
    enabled: Boolean(scopeKey) && Boolean(truckUuid),
    staleTime: STALE_MS,
  });
}

/**
 * The truck's latest provider fuel report that states an MPG
 * (`GET /trucks/{uuid}/utilization`, Motive `vehicle_utilization` / Samsara
 * `fuel-energy`), or `null` when none does. Newest period first; a report
 * whose provider supplies no efficiency is skipped, not read as 0 mpg.
 * Reports are periodic rollups, so this is cached long.
 */
export function useTruckUtilization(truckUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: ["utilization", scopeKey, "truck", truckUuid, "latest-mpg"],
    queryFn: () => trucksListTruckUtilization(truckUuid!, { sort: "period_end:desc", limit: 10 }),
    enabled: Boolean(scopeKey) && Boolean(truckUuid),
    staleTime: 30 * 60_000,
    select: (page) => (page.items ?? []).find((report) => (report.efficiency_mpg ?? 0) > 0) ?? null,
  });
}

/** Latest telematics snapshot for a trailer (`GET /trailers/{uuid}/telematics`). */
export function useTrailerTelematics(trailerUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: ["telematics", scopeKey, "trailer", trailerUuid],
    queryFn: () => trailersGetTrailerTelematics(trailerUuid!),
    enabled: Boolean(scopeKey) && Boolean(trailerUuid),
    staleTime: STALE_MS,
  });
}
