"use client";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { isNotFoundError } from "@/shared/lib/errors";
import { useScopeKey } from "@/shared/tenancy";
import { driversListDriverEmployments } from "@/shared/api/generated/drivers/drivers";
import type { DriverEmploymentRead } from "@/shared/api/generated/models";

import { driversKeys } from "../api/query-keys";

export type DriverEmploymentsParams = {
  /** Serialized querykit envelope, if the caller needs to narrow the stints. */
  filters?: string;
  /** Defaults to the newest stint first. */
  sort?: string;
  /** Page size; further pages load with `fetchNextPage` (`hasNext`). */
  limit?: number;
};

/**
 * The driver's stints at companies, newest first (`GET
 * /drivers/{uuid}/employments`, a querykit page). Filtered by ACCESS, not by
 * the selection: a company keeps seeing its own past stints after the driver
 * moved on, so this still answers while the detail is a 404 — and its open
 * stint (`current`) names where the driver works now when that company is one
 * the user can reach. A 404 (never at an accessible company) is final.
 */
export function useDriverEmploymentsQuery(
  driverUuid: string | null | undefined,
  params: DriverEmploymentsParams = {},
  options: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();
  const { filters, sort = "started_on:desc", limit = 50 } = params;

  // Paged, so a long history is never cut silently: the newest page (which
  // holds the open period — `current`) comes first, older ones on demand.
  const query = useInfiniteListQuery({
    queryKey: driversKeys.employments(scopeKey, driverUuid ?? "", {
      filters,
      sort,
      limit,
      _infinite: true,
    }),
    queryFn: (page) => driversListDriverEmployments(driverUuid!, { filters, sort, limit, page }),
    enabled: Boolean(scopeKey && driverUuid) && options.enabled !== false,
    retry: (failureCount, error) => !isNotFoundError(error) && failureCount < 3,
  });

  const rows: DriverEmploymentRead[] = query.rows;
  return {
    ...query,
    rows,
    /** The open stint (no `ended_on`) — the driver's employer now, when accessible. */
    current: rows.find((row) => !row.ended_on) ?? null,
  };
}
