"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { getTripSettlement } from "../api/trip";
import { loadsKeys } from "../api/query-keys";

/**
 * The driver payroll line(s) this trip's money landed in (`GET
 * /trips/{uuid}/settlement`) — the Payroll card. Empty array until payroll
 * picks the trip up; two entries on a team/relay trip.
 */
export const useTripSettlementQuery = (tripUuid: string | null | undefined) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.tripSettlement(scopeKey, tripUuid ?? "none"),
    queryFn: () => getTripSettlement(tripUuid as string),
    enabled: Boolean(scopeKey && tripUuid),
  });
};
