"use client";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { isNotFoundError } from "@/shared/lib/errors";
import { useScopeKey } from "@/shared/tenancy";
import { trailersListTrailerCompanyAssignments } from "@/shared/api/generated/trailers/trailers";
import type { TrailerAssignmentRead } from "@/shared/api/generated/models";

import { trailersKeys } from "../api/query-keys";

export type TrailerAssignmentsParams = {
  /** Serialized querykit envelope, if the caller needs to narrow the periods. */
  filters?: string;
  /** Defaults to the newest period first. */
  sort?: string;
  /** Page size; further pages load with `fetchNextPage` (`hasNext`). */
  limit?: number;
};

/**
 * The trailer's company periods, newest first (`GET /trailers/{uuid}/assignments`,
 * a querykit page). Filtered by ACCESS, not by the selection: a company keeps
 * seeing its own past periods after the trailer left it, which is why this still
 * answers while the detail is a 404 — and why its open period (`current`)
 * names where the trailer went when that company is one the user can reach.
 * A 404 (neither visible nor ever at an accessible company) is final.
 */
export function useTrailerAssignmentsQuery(
  trailerUuid: string | null | undefined,
  params: TrailerAssignmentsParams = {},
  options: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();
  const { filters, sort = "started_on:desc", limit = 50 } = params;

  // Paged, so a long history is never cut silently: the newest page (which
  // holds the open period — `current`) comes first, older ones on demand.
  const query = useInfiniteListQuery({
    queryKey: trailersKeys.assignments(scopeKey, trailerUuid ?? "", {
      filters,
      sort,
      limit,
      _infinite: true,
    }),
    queryFn: (page) =>
      trailersListTrailerCompanyAssignments(trailerUuid!, { filters, sort, limit, page }),
    enabled: Boolean(scopeKey && trailerUuid) && options.enabled !== false,
    retry: (failureCount, error) => !isNotFoundError(error) && failureCount < 3,
  });

  const rows: TrailerAssignmentRead[] = query.rows;
  return {
    ...query,
    rows,
    /** The open period (no `ended_on`) — the company the trailer is at now, when accessible. */
    current: rows.find((row) => !row.ended_on) ?? null,
  };
}
