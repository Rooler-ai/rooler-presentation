import { keepPreviousData, useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query";

import { carriersGetFmcsaSyncStatus } from "@/shared/api/generated/carriers/carriers";
import {
  inspectionsGetInspection,
  inspectionsGetInspectionFmcsaRecord,
  inspectionsInspectionsAttention,
  inspectionsInspectionsAttentionQueryConfig,
  inspectionsInspectionsSummary,
  inspectionsListInspections,
  inspectionsSmsPointsForecast,
} from "@/shared/api/generated/inspections/inspections";
import type { PageInspectionListItem } from "@/shared/api/generated/models";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { inspectionBoardKeys } from "../api/board-keys";
import { useScopeKey } from "@/shared/tenancy";
import {
  ATTENTION_PAGE_SIZE,
  asAttentionPage,
  type AttentionListParams,
} from "../lib/attention-params";
import {
  countParamsFor,
  RESULT_FILTERS,
  type InspectionsListParams,
  type ResultFilterCounts,
} from "../lib/list-params";

/** The "Points coming off" window. */
export const POINTS_FORECAST_DAYS = 60;

const useReadGate = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.INSPECTION_READ);
  return { scopeKey, enabled: Boolean(scopeKey) && canRead };
};

/** `GET /safety/inspections/summary` — the five cards. */
export const useInspectionsBoardSummary = () => {
  const { scopeKey, enabled } = useReadGate();
  return useQuery({
    queryKey: inspectionBoardKeys.summary(scopeKey),
    queryFn: () => inspectionsInspectionsSummary(),
    enabled,
  });
};

/**
 * `GET /safety/inspections/attention?page=…` — the "Needs attention" cards under
 * the toolbar's narrowing, a page at a time as the panel scrolls (BAC-508).
 * `meta.counts_by_kind` / `meta.overdue` ride on every page (read off the first).
 */
export const useInspectionsAttention = (params: AttentionListParams) => {
  const { scopeKey, enabled } = useReadGate();
  return useInfiniteListQuery({
    queryKey: inspectionBoardKeys.attention(scopeKey, { ...params, limit: ATTENTION_PAGE_SIZE }),
    queryFn: (page) =>
      inspectionsInspectionsAttention({ ...params, page, limit: ATTENTION_PAGE_SIZE }).then(
        (result) => asAttentionPage(result),
      ),
    enabled,
    placeholderData: keepPreviousData,
  });
};

/** The tab's badge: every open card, whatever the toolbar shows — `meta.total` of a one-row read. */
export const useInspectionsAttentionTotal = () => {
  const { scopeKey, enabled } = useReadGate();
  return useQuery({
    queryKey: inspectionBoardKeys.attention(scopeKey, { limit: 1 }),
    queryFn: () =>
      inspectionsInspectionsAttention({ page: 1, limit: 1 }).then(
        (result) => asAttentionPage(result, 1).meta.total,
      ),
    enabled,
  });
};

const DRIVER_UNKNOWN_PARAMS = {
  filters: JSON.stringify({ kind: { $eq: "driver_unknown" } }),
  limit: 200,
};

/** The open "Needs a person" cards (the API's page cap) — the table rows' candidate names. */
export const useDriverUnknownCards = () => {
  const { scopeKey, enabled } = useReadGate();
  return useQuery({
    queryKey: inspectionBoardKeys.attention(scopeKey, DRIVER_UNKNOWN_PARAMS),
    queryFn: () =>
      inspectionsInspectionsAttention({ ...DRIVER_UNKNOWN_PARAMS, page: 1 }).then(
        (result) => asAttentionPage(result, DRIVER_UNKNOWN_PARAMS.limit).items,
      ),
    enabled,
  });
};

/** `GET /safety/inspections/attention/query-config` — the queue's filter panel. */
export const useAttentionQueryConfig = () =>
  useQueryConfig("inspections-attention", inspectionsInspectionsAttentionQueryConfig);

/** Rows per page of the Inspections table (the API clamps at 200). */
const LIST_PAGE_SIZE = 50;

/** `GET /safety/inspections`, paged as the Inspections table scrolls. */
export const useInspectionsBoardList = (params: InspectionsListParams) => {
  const { scopeKey, enabled } = useReadGate();
  return useInfiniteQuery({
    queryKey: inspectionBoardKeys.list(scopeKey, { ...params, limit: LIST_PAGE_SIZE }),
    queryFn: ({ pageParam }) =>
      inspectionsListInspections({ ...params, limit: LIST_PAGE_SIZE, page: pageParam as number }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.has_next ? last.meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled,
  });
};

/**
 * The result pills' counts: one `limit=1` read per filter over the table's
 * current narrowing (search + panel filters), keeping only `meta.total`.
 */
export const useInspectionsResultCounts = (params: InspectionsListParams): ResultFilterCounts => {
  const { scopeKey, enabled } = useReadGate();
  const results = useQueries({
    queries: RESULT_FILTERS.map(({ value }) => {
      const countParams = countParamsFor(params, value);
      return {
        queryKey: inspectionBoardKeys.count(scopeKey, countParams),
        queryFn: () => inspectionsListInspections({ ...countParams, limit: 1, page: 1 }),
        select: (page: PageInspectionListItem) => page.meta.total,
        placeholderData: keepPreviousData,
        enabled,
      };
    }),
  });
  const counts: ResultFilterCounts = {};
  RESULT_FILTERS.forEach(({ value }, index) => {
    const total = results[index]?.data;
    if (total !== undefined) counts[value] = total;
  });
  return counts;
};

/** `GET /safety/inspections/{uuid}` — an expanded row; fetched only while open. */
export const useInspectionBoardDetail = (uuid: string, open: boolean) => {
  const { scopeKey, enabled } = useReadGate();
  return useQuery({
    queryKey: inspectionBoardKeys.detail(scopeKey, uuid),
    queryFn: () => inspectionsGetInspection(uuid),
    enabled: enabled && open,
  });
};

/** `GET /safety/sms/points-forecast?days=60` — the rail. */
export const usePointsForecast = () => {
  const { scopeKey, enabled } = useReadGate();
  return useQuery({
    queryKey: inspectionBoardKeys.pointsForecast(scopeKey, POINTS_FORECAST_DAYS),
    queryFn: () => inspectionsSmsPointsForecast({ days: POINTS_FORECAST_DAYS }),
    enabled,
  });
};

/** `GET /safety/inspections/{uuid}/fmcsa` — the live FMCSA lookup ("See what FMCSA has"). */
export const useInspectionFmcsaRecord = (uuid: string | null) => {
  const { scopeKey, enabled } = useReadGate();
  return useQuery({
    queryKey: inspectionBoardKeys.fmcsa(scopeKey, uuid ?? ""),
    queryFn: () => inspectionsGetInspectionFmcsaRecord(uuid ?? ""),
    enabled: enabled && Boolean(uuid),
  });
};

/** `GET /safety/fmcsa/sync-status` — "FMCSA data through …"; needs `carrier:read`. */
export const useFmcsaSyncStatus = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CARRIER_READ);
  return useQuery({
    queryKey: inspectionBoardKeys.syncStatus(scopeKey),
    queryFn: () => carriersGetFmcsaSyncStatus(),
    enabled: Boolean(scopeKey) && canRead,
  });
};
