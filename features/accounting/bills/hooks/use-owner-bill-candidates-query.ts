"use client";

import { useQuery } from "@tanstack/react-query";

import { companyUuidParams, useScopeKey, useSingleCompanyId } from "@/shared/tenancy";

import { billsBatchesApi } from "../api/bills-requests";
import { billsBatchesKeys } from "../api/query-keys";

export interface OwnerBillCandidatesParams {
  periodStart?: string;
  periodEnd?: string;
  search?: string;
  /** Off by default: an owner who earned nothing may still owe a balance instalment. */
  withEarningsOnly?: boolean;
  /** Drop vendors whose bill for this period is already posted or paid. */
  availableOnly?: boolean;
  /** 'active' (holds a live owner contract) or 'inactive' — omit for either. */
  contract?: "active" | "inactive";
  /**
   * The company the batch would be opened in (`useTargetCompanyUuid()`) — a
   * company uuid, never the scope key. `null` = not chosen yet: under several
   * companies the endpoint 422s without it, so the request waits.
   */
  companyUuid: string | null;
}

/**
 * Candidate owner-operators for a bills batch — the vendor twin of AP's
 * `useEligibleDriversQuery`. Reads `GET /accounting/bills/batches/vendors`,
 * a filterable list (not a computed preview) declared ahead of `/{batch_uuid}`
 * on the backend — the route it replaced (`preview-owner-bills`) sorted after
 * that path segment and was unreachable, always 422ing from the batch-detail
 * route instead of ever running.
 *
 * A batch is one company's: `company_uuid` is sent whenever the page is not
 * scoped to exactly that company. Errors stay on `query.error` (the view shows
 * them) instead of reading as an empty candidate list.
 */
export const useOwnerBillCandidatesQuery = (
  params: OwnerBillCandidatesParams,
  opts?: { enabled?: boolean },
) => {
  const scopeKey = useScopeKey();
  const singleCompanyId = useSingleCompanyId();
  const { periodStart, periodEnd, companyUuid } = params;

  const queryParams = {
    period_start: periodStart ?? "",
    period_end: periodEnd ?? "",
    search: params.search || undefined,
    with_earnings_only: params.withEarningsOnly ?? false,
    ...(params.availableOnly ? { available_only: true } : {}),
    ...(params.contract ? { contract: params.contract } : {}),
    limit: 100,
    ...companyUuidParams(companyUuid, singleCompanyId),
  };

  const query = useQuery({
    queryKey: billsBatchesKeys.vendors(scopeKey, queryParams),
    queryFn: () => billsBatchesApi.listVendors(queryParams),
    // The window and the company are required, so the request is held until the caller has both.
    enabled:
      (opts?.enabled ?? true) &&
      Boolean(scopeKey) &&
      Boolean(companyUuid) &&
      Boolean(periodStart) &&
      Boolean(periodEnd),
  });

  const candidates = query.data?.items ?? [];

  return { ...query, candidates };
};
