"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import axios from "axios";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import {
  SubmissionRecipientType,
  SubmissionSourceType,
  type SubmissionDisputeQueueItem,
  type SubmissionRead,
} from "@/shared/api/generated/models";

import { apSubmissionsApi } from "../api/ap-submissions";
import { apSubmissionsKeys } from "../api/query-keys";

const PAGE_SIZE = 50;

export interface SubmissionLookupParams {
  /** Settlement (driver-payroll-line) uuid — the submission source. */
  dplUuid: string;
  /** Recipient driver uuid. */
  driverUuid: string;
}

/**
 * The single submission for this settlement → driver pair —
 * `GET /accounting/submissions/lookup`. Its `deliveries[]` is the per-channel
 * send log surfaced in the settlement's "Submissions" tab. A 404 means "never
 * sent" (not an error): we resolve to `null` so the UI shows an empty state
 * instead of a failure.
 */
export function useSubmissionLookupQuery({ dplUuid, driverUuid }: SubmissionLookupParams) {
  const scopeKey = useScopeKey();

  const query = useQuery<SubmissionRead | null>({
    queryKey: apSubmissionsKeys.lookup(scopeKey, { dplUuid, driverUuid }),
    queryFn: async () => {
      try {
        return await apSubmissionsApi.lookup({
          source_type: SubmissionSourceType.driver_payroll_line,
          source_uuid: dplUuid,
          recipient_type: SubmissionRecipientType.driver,
          recipient_uuid: driverUuid,
        });
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(scopeKey) && Boolean(dplUuid) && Boolean(driverUuid),
  });

  const deliveries = query.data?.deliveries ?? [];

  return {
    ...query,
    submission: query.data ?? null,
    deliveries,
    total: deliveries.length,
  };
}

export interface DisputesQueryParams {
  /** Scope the queue to a single submission (this settlement's). Omit → the
   * whole company queue. The query stays disabled until it is known. */
  submissionUuid?: string | null;
}

/**
 * Dispute ops queue — `GET /accounting/submissions/disputes` (open + resolved).
 * Scoped client-side to a single submission when `submissionUuid` is given, so
 * the settlement's "Disputes" tab shows only this settlement's disputes. The
 * queue is small; if it grows this should move to a server-side filter.
 */
export function useInfiniteDisputesQuery(params: DisputesQueryParams = {}) {
  const scopeKey = useScopeKey();
  const submissionUuid = params.submissionUuid ?? undefined;

  const query = useInfiniteQuery({
    queryKey: apSubmissionsKeys.disputes(scopeKey, { submission_uuid: submissionUuid }),
    queryFn: ({ pageParam = 1 }) =>
      apSubmissionsApi.disputes({
        open_only: false,
        page: pageParam as number,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && Boolean(submissionUuid),
  });

  const allRows: SubmissionDisputeQueueItem[] = useFlattenInfinitePages(
    query.data?.pages,
    (p) => p.items ?? [],
  );
  const rows = submissionUuid
    ? allRows.filter((row) => row.submission_uuid === submissionUuid)
    : allRows;

  return {
    ...query,
    rows,
    hasNext: query.hasNextPage,
    total: rows.length,
  };
}
