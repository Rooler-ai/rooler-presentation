"use client";

import { useCallback } from "react";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import { carriersGetFmcsaSyncStatus } from "@/shared/api/generated/carriers/carriers";
import {
  companyComplianceDeleteMyCarrierPercentiles,
  companyComplianceGetMySmsCategory,
  companyComplianceGetMySmsOverview,
  companyCompliancePutMyCarrierPercentiles,
} from "@/shared/api/generated/company-compliance/company-compliance";
import {
  inspectionsCreateCrashDataqsDraft,
  inspectionsListInspections,
} from "@/shared/api/generated/inspections/inspections";
import type {
  CarrierPercentilesUpdate,
  DisputeCreate,
  InspectionsListInspectionsParams,
  SafetyDisputesListDisputesParams,
  SafetyViolationsListViolationsParams,
  ViolationPage,
} from "@/shared/api/generated/models";
import {
  safetyDisputesListDisputes,
  safetyDisputesOpenDispute,
} from "@/shared/api/generated/safety-disputes/safety-disputes";
import { safetyViolationsListViolations } from "@/shared/api/generated/safety-violations/safety-violations";
import { httpStatusOf, logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { smsRecordKeys } from "../api/sms-record-keys";
import { useScopeKey } from "@/shared/tenancy";

/** How many top violations the category detail asks for (the server's cap is 100). */
export const CATEGORY_ROW_LIMIT = 25;

/**
 * `GET /safety/carriers/mine/sms` — today's record: the categories, alerts,
 * figures and crashes. `enabled` false (the release flag off) asks nothing.
 */
export function useSmsOverviewQuery(enabled = true) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CARRIER_READ);
  return useQuery({
    queryKey: smsRecordKeys.overview(scopeKey),
    queryFn: () => companyComplianceGetMySmsOverview(),
    enabled: enabled && Boolean(scopeKey) && canRead,
  });
}

/** `GET /safety/carriers/mine/sms/{key}` — the selected category's points table. */
export function useSmsCategoryQuery(categoryKey: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CARRIER_READ);
  return useQuery({
    queryKey: smsRecordKeys.category(scopeKey, categoryKey ?? "", CATEGORY_ROW_LIMIT),
    queryFn: () =>
      companyComplianceGetMySmsCategory(categoryKey ?? "", { limit: CATEGORY_ROW_LIMIT }),
    enabled: Boolean(scopeKey) && canRead && Boolean(categoryKey),
    placeholderData: keepPreviousData,
  });
}

/** `GET /safety/fmcsa/sync-status` — the strip's "FMCSA SMS snapshot · {date}". */
export function useSmsSnapshotDate() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CARRIER_READ);
  const query = useQuery({
    queryKey: smsRecordKeys.syncStatus(scopeKey),
    queryFn: () => carriersGetFmcsaSyncStatus(),
    enabled: Boolean(scopeKey) && canRead,
    staleTime: 5 * 60_000,
  });
  return query.data?.sms_snapshot_date ?? null;
}

/**
 * After a write that moves the record: the record view itself, the outlook
 * (its "Open disputes that win"), the tab badges and the boards a dispute
 * touches.
 */
function useRefreshRecord() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useCallback(
    (alsoAreas: readonly ("disputes" | "inspections" | "violations" | "crashes")[] = []) => {
      const keys = [
        safetyKeys.smsOutlook(scopeKey),
        safetyKeys.summary(scopeKey),
        ...alsoAreas.map((area) => safetyKeys.area(scopeKey, area)),
      ];
      for (const queryKey of keys) {
        void queryClient.invalidateQueries({ queryKey }).catch(logger.captureException);
      }
    },
    [scopeKey, queryClient],
  );
}

/** `PUT /carriers/mine/sms/carrier-percentiles` (`sms_percentile:update`). The dialog shows the 422. */
export function usePutOwnPercentilesMutation() {
  const refresh = useRefreshRecord();
  return useMutation({
    mutationKey: ["safety", "sms-record", "put-own-percentiles"],
    mutationFn: (body: CarrierPercentilesUpdate) => companyCompliancePutMyCarrierPercentiles(body),
    onSuccess: () => refresh(),
  });
}

/**
 * `DELETE /carriers/mine/sms/carrier-percentiles`. A 404 means there was
 * nothing to clear: treated as done.
 */
export function useClearOwnPercentilesMutation() {
  const refresh = useRefreshRecord();
  return useMutation({
    mutationKey: ["safety", "sms-record", "clear-own-percentiles"],
    mutationFn: async () => {
      try {
        await companyComplianceDeleteMyCarrierPercentiles();
      } catch (error) {
        if (httpStatusOf(error) !== 404) throw error;
      }
    },
    onSuccess: () => refresh(),
  });
}

/**
 * A violation's "Challenge in DataQs": `POST /safety/disputes`, so it lands on
 * the Disputes board (and in the outlook's "Open disputes that win"). The
 * inline form shows the error itself.
 */
export function useChallengeViolationMutation() {
  const refresh = useRefreshRecord();
  return useMutation({
    mutationKey: ["safety", "sms-record", "challenge-violation"],
    mutationFn: (body: DisputeCreate) => safetyDisputesOpenDispute(body),
    onSuccess: () => refresh(["disputes", "inspections", "violations"]),
  });
}

/** "Request preventability review": `POST /safety/crashes/{uuid}/dataqs-draft` (opens the crash's dispute). */
export function useRequestPreventabilityMutation() {
  const refresh = useRefreshRecord();
  return useMutation({
    mutationKey: ["safety", "sms-record", "request-preventability"],
    mutationFn: (crashUuid: string) => inspectionsCreateCrashDataqsDraft(crashUuid, null),
    onSuccess: () => refresh(["disputes", "crashes"]),
  });
}

/* ------------------------------------------------------------ records card */

/** Rows a records table asks for at a time; the grid asks for the next page near its end. */
export const RECORDS_PAGE_SIZE = 25;

/** The querykit page meta every list here answers with. */
type PageMeta = { has_next?: boolean | null; total?: number | null } | null | undefined;
const nextPage = (meta: PageMeta, pages: number): number | undefined =>
  meta?.has_next ? pages + 1 : undefined;

/**
 * Records › Inspections: the 24-month window, newest first, one `result`
 * filter, a page at a time. A new filter is a new list: it loads from its
 * first page (the grid shows its skeleton) rather than keeping the old rows.
 */
export function useRecordInspectionsQuery(params: {
  windowStart: string | null;
  result: "clean" | "violations" | "oos" | null;
}) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.INSPECTION_READ);
  const request: Omit<InspectionsListInspectionsParams, "page"> = {
    sort: "inspection_date:desc",
    limit: RECORDS_PAGE_SIZE,
    ...(params.result ? { result: params.result } : {}),
    ...(params.windowStart
      ? { filters: JSON.stringify({ inspection_date: { $gte: params.windowStart } }) }
      : {}),
  };
  return useInfiniteQuery({
    queryKey: smsRecordKeys.inspections(scopeKey, request),
    queryFn: ({ pageParam }) => inspectionsListInspections({ ...request, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => nextPage(last.meta, pages.length),
    enabled: Boolean(scopeKey) && canRead,
  });
}

const isViolationPage = (value: unknown): value is ViolationPage =>
  Boolean(value) && Array.isArray((value as ViolationPage).items) && "meta" in (value as object);

/** Records › Violations: the 24-month list, newest first (it can't sort by points yet). */
export function useRecordViolationsQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.INSPECTION_READ);
  const request: Omit<SafetyViolationsListViolationsParams, "page"> = {
    period_days: 730,
    sort: "inspection.inspection_date:desc",
    limit: RECORDS_PAGE_SIZE,
  };
  return useInfiniteQuery({
    queryKey: smsRecordKeys.violations(scopeKey, request),
    queryFn: async ({ pageParam }) => {
      const page = await safetyViolationsListViolations({ ...request, page: pageParam });
      return isViolationPage(page) ? page : { items: [], meta: { has_next: false, total: 0 } };
    },
    initialPageParam: 1,
    getNextPageParam: (last, pages) => nextPage(last.meta as PageMeta, pages.length),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** Records › Disputes: every dispute (`dataqs:read`), a page at a time. */
export function useRecordDisputesQuery(enabled = true) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  const request: Omit<SafetyDisputesListDisputesParams, "page"> = {
    state: "all",
    limit: RECORDS_PAGE_SIZE,
  };
  return useInfiniteQuery({
    queryKey: smsRecordKeys.disputes(scopeKey, request),
    queryFn: ({ pageParam }) => safetyDisputesListDisputes({ ...request, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => nextPage(last.meta, pages.length),
    enabled: enabled && Boolean(scopeKey) && canRead,
  });
}
