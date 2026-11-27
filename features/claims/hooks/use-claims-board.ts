import { useCallback, useMemo } from "react";
import { useInfiniteQuery, useMutation, useQueries, useQuery } from "@tanstack/react-query";

import { downloadSafetyBlob, safetyKeys } from "@/entities/safety";
import {
  claimsClaimsQueryConfig,
  claimsClaimsSummary,
  claimsListClaims,
} from "@/shared/api/generated/claims/claims";
import type { ClaimsListClaimsParams } from "@/shared/api/generated/models";
import { useFlattenInfinitePages, useUrlParam } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { claimTypeFilters, claimsCsvToast, withClaimFaultFilter } from "../lib/claims-board";
import { useScopeKey } from "@/shared/tenancy";
import {
  CLAIMS_BOARD_STATES,
  CLAIMS_BOARD_STATE_PARAM,
  CLAIMS_BOARD_TYPE_PARAM,
  CLAIM_TYPE_ALL,
  CLAIM_TYPE_FILTER_OPTIONS,
  isClaimsBoardState,
  type ClaimsBoardState,
} from "../model/claims-board";

/** What narrows the board: the tab, search, the type + panel (as `filters`) and the column sort. */
export interface ClaimsBoardQuery {
  state: ClaimsBoardState;
  search?: string;
  filters?: string;
  sort?: string;
}

const PAGE_SIZE = 50;

/**
 * The request params. `sort` only once a column header asks for one — the
 * server's default order is the board's (open first by next action; closed:
 * most recently closed first).
 */
const toParams = ({ state, search, filters, sort }: ClaimsBoardQuery): ClaimsListClaimsParams => ({
  state,
  ...(search?.trim() && { search: search.trim() }),
  ...(filters && { filters }),
  ...(sort && { sort }),
});

/**
 * The board's `filters`, read from the URL alone — the panel's rules plus the
 * type select's `?type=` (merged under the rules, as a tab filter is) — so the
 * page's tab counts and the board's list, each calling this, cannot drift.
 */
export const useClaimsBoardFilters = () => {
  const { data: rawQueryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "claims",
    claimsClaimsQueryConfig,
  );
  const queryConfig = useMemo(() => withClaimFaultFilter(rawQueryConfig), [rawQueryConfig]);
  const { rules, setRules } = useUrlFilterRules();
  const [typeParam, setTypeParam] = useUrlParam(CLAIMS_BOARD_TYPE_PARAM, { method: "replace" });
  const claimType =
    CLAIM_TYPE_FILTER_OPTIONS.find((option) => option.value === typeParam)?.value ?? CLAIM_TYPE_ALL;

  const filters = useMemo(
    () => mergeFiltersJson(claimTypeFilters(claimType), rulesToFiltersParam(rules, queryConfig)),
    [claimType, rules, queryConfig],
  );
  const setClaimType = useCallback(
    (value: string) => setTypeParam(value === CLAIM_TYPE_ALL ? null : value),
    [setTypeParam],
  );

  return { queryConfig, isConfigLoading, rules, setRules, claimType, setClaimType, filters };
};

/** `GET /safety/claims/summary` — the five cards. */
export const useClaimsSummaryQuery = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: safetyKeys.sub(scopeKey, "claims", "summary"),
    queryFn: () => claimsClaimsSummary(),
    enabled: Boolean(scopeKey) && canRead,
  });
};

/** The board's list, paged as it scrolls. */
export const useClaimsBoardQuery = (query: ClaimsBoardQuery) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  const { state, search, filters, sort } = query;
  const params = useMemo(
    () => toParams({ state, search, filters, sort }),
    [state, search, filters, sort],
  );

  const result = useInfiniteQuery({
    queryKey: safetyKeys.list(scopeKey, "claims", params),
    queryFn: ({ pageParam }) =>
      claimsListClaims({ ...params, page: pageParam as number, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey) && canRead,
  });

  const rows = useFlattenInfinitePages(result.data?.pages, (page) => page.items ?? []);
  return { ...result, rows };
};

/**
 * Each state's count under the type select and the panel — the summary only
 * has `open` (design G12), so each state asks for one row and reads
 * `meta.total`. The search box stays out: a count per keystroke would be three
 * requests each time.
 */
export const useClaimsStateCounts = ({ filters }: Pick<ClaimsBoardQuery, "filters">) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);

  const results = useQueries({
    queries: CLAIMS_BOARD_STATES.map(({ value }) => {
      const params = toParams({ state: value, filters });
      return {
        queryKey: safetyKeys.sub(scopeKey, "claims", "count", params),
        queryFn: () => claimsListClaims({ ...params, page: 1, limit: 1 }),
        enabled: Boolean(scopeKey) && canRead,
      };
    }),
  });

  return Object.fromEntries(
    CLAIMS_BOARD_STATES.map(({ value }, index) => [value, results[index]?.data?.meta.total]),
  ) as Record<ClaimsBoardState, number | undefined>;
};

/** The toolbar's Status select (Figma 5820:100567): Open (the default) / Closed / All in `?state=`. */
export const useClaimsBoardState = () => {
  const [raw, setRaw] = useUrlParam(CLAIMS_BOARD_STATE_PARAM, { method: "replace" });
  const state: ClaimsBoardState = isClaimsBoardState(raw) ? raw : "open";
  const setState = useCallback(
    (next: string) => setRaw(next === "open" || !isClaimsBoardState(next) ? null : next),
    [setRaw],
  );
  return { state, setState };
};

/** The toolbar Export: the whole filtered list (no paging), in the board's order, as claims.csv. */
export const useDownloadClaimsCsvMutation = () =>
  useMutation({
    mutationFn: (query: ClaimsBoardQuery) =>
      downloadSafetyBlob(
        (options) => claimsListClaims({ ...toParams(query), format: "csv" }, options),
        "claims.csv",
      ),
    onSuccess: ({ filename, rowCount }) => showSuccessToast(claimsCsvToast(filename, rowCount)),
    onError: (error) => showApiErrorToast(error, "Couldn't download the claims"),
  });
