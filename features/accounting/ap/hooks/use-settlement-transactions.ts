"use client";

import { useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { supportsFilter } from "@/shared/ui/query-filters";
import type { QueryConfig } from "@/shared/api/generated/models";

import { apSettlementTransactionsApi } from "../api/ap-settlement-transactions";
import { apChargeLinesKeys, apDriverPayrollLinesKeys, apPayrollRunsKeys } from "../api/query-keys";

const PAGE_SIZE = 50;

export interface SettlementTransactionsScope {
  driverUuid: string;
  /** Inclusive `YYYY-MM-DD` bounds; omitted when the range is unset or unfilterable. */
  from?: string | null;
  to?: string | null;
}

/**
 * What the endpoint will actually let us narrow by.
 *
 * The filterable set is runtime-only, so every clause is asked for rather than
 * assumed — sending one the backend has not declared is a 400, not a silently
 * ignored key. Mirrors how the company-wide fuel/toll tables gate their views.
 */
export interface TransactionFilterSupport {
  /** Without this the tab would show every driver's transactions, so it gates the query. */
  driver: boolean;
  /** Narrows to driver-borne rows; refusals catch the rest, so this is optional. */
  billable: boolean;
  /** Gates the date-range picker. */
  postDate: boolean;
}

export const getTransactionFilterSupport = (
  config: QueryConfig | undefined,
): TransactionFilterSupport => ({
  driver: supportsFilter(config, "driver.uuid", "$eq"),
  billable: supportsFilter(config, "billable", "$eq"),
  postDate:
    supportsFilter(config, "post_date", "$gte") && supportsFilter(config, "post_date", "$lte"),
});

/**
 * The querykit fragment scoping a list to one driver's chargeable transactions
 * in a window.
 *
 * `charged` is deliberately absent: it is a declared **query parameter** on both
 * endpoints, not a filters clause, and passing it as a filter is rejected.
 *
 * The window filters `post_date` because that is the field payroll matches a
 * charge to a run by; filtering on when the fuel was pumped would let an
 * operator charge rows that then land on a different settlement.
 */
const buildScopeFilter = (
  scope: SettlementTransactionsScope,
  support: TransactionFilterSupport,
): string | undefined => {
  const filter: Record<string, unknown> = {};
  if (support.driver) filter["driver.uuid"] = { $eq: scope.driverUuid };
  // A non-billable row is company-borne and would only come back refused.
  if (support.billable) filter.billable = { $eq: true };
  if (support.postDate && (scope.from || scope.to)) {
    filter.post_date = {
      ...(scope.from ? { $gte: scope.from } : {}),
      ...(scope.to ? { $lte: scope.to } : {}),
    };
  }
  return Object.keys(filter).length ? JSON.stringify(filter) : undefined;
};

const listQueryKey = (scopeKey: ScopeKey, kind: "fuel" | "toll", filters: string) =>
  [scopeKey, "ap", "settlement-transactions", kind, filters] as const;

const nextPage = (loaded: number, pages: number) => (loaded < PAGE_SIZE ? undefined : pages + 1);

/** One driver's chargeable fuel purchases in the window. */
export const useSettlementFuelTransactionsQuery = (
  scope: SettlementTransactionsScope,
  support: TransactionFilterSupport,
  /** `false` is the review queue; `true` is what has already been charged. */
  charged: boolean,
  enabled = true,
) => {
  const scopeKey = useScopeKey();
  const filters = buildScopeFilter(scope, support);

  const query = useInfiniteQuery({
    queryKey: [...listQueryKey(scopeKey, "fuel", filters ?? ""), charged],
    queryFn: ({ pageParam }) =>
      apSettlementTransactionsApi.listFuel({
        // A declared query param, not a filters clause.
        charged,
        filters,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => nextPage(last.items?.length ?? 0, pages.length),
    // Without a driver clause this would list every driver's transactions, so
    // the query is held rather than showing the wrong rows.
    enabled: Boolean(scopeKey) && Boolean(scope.driverUuid) && support.driver && enabled,
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (page) => page.items ?? []);
  return { ...query, rows, total: query.data?.pages[0]?.meta?.total ?? rows.length };
};

/** One driver's chargeable tolls in the window. */
export const useSettlementTollTransactionsQuery = (
  scope: SettlementTransactionsScope,
  support: TransactionFilterSupport,
  /** `false` is the review queue; `true` is what has already been charged. */
  charged: boolean,
  enabled = true,
) => {
  const scopeKey = useScopeKey();
  const filters = buildScopeFilter(scope, support);

  const query = useInfiniteQuery({
    queryKey: [...listQueryKey(scopeKey, "toll", filters ?? ""), charged],
    queryFn: ({ pageParam }) =>
      apSettlementTransactionsApi.listTolls({
        // A declared query param, not a filters clause.
        charged,
        filters,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => nextPage(last.items?.length ?? 0, pages.length),
    // Without a driver clause this would list every driver's transactions, so
    // the query is held rather than showing the wrong rows.
    enabled: Boolean(scopeKey) && Boolean(scope.driverUuid) && support.driver && enabled,
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (page) => page.items ?? []);
  return { ...query, rows, total: query.data?.pages[0]?.meta?.total ?? rows.length };
};

/**
 * Charge selected transactions back to their drivers.
 *
 * Partial success is the contract, not an error path: `not_billable` is decided
 * server-side against the driver's live contract at charge time, so the caller
 * cannot know in advance which rows will be refused. Callers must read
 * `refused`, never just the absence of a thrown error.
 *
 * Every charge names this settlement (`dplUuid`), so its line lands on it at
 * once and the settlement's charge list, its totals and the run's move — all
 * are invalidated here, with the settlement itself (its header reads Deductions
 * and Payout off the line's own record).
 */
export const useBulkChargeTransactionsMutation = (
  kind: "fuel" | "toll",
  { dplUuid, payrollRunUuid }: { dplUuid: string; payrollRunUuid: string },
) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuids: string[]) =>
      kind === "fuel"
        ? apSettlementTransactionsApi.chargeFuel(uuids, dplUuid)
        : apSettlementTransactionsApi.chargeTolls(uuids, dplUuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [scopeKey, "ap", "settlement-transactions", kind],
      });
      void queryClient.invalidateQueries({
        queryKey: apDriverPayrollLinesKeys.totals(scopeKey, dplUuid),
      });
      void queryClient.invalidateQueries({
        queryKey: apPayrollRunsKeys.totals(scopeKey, payrollRunUuid),
      });
      // The charge lines land on the settlement's Charges tab.
      void queryClient.invalidateQueries({ queryKey: apChargeLinesKeys.root() });
      void queryClient.invalidateQueries({
        queryKey: apDriverPayrollLinesKeys.detail(scopeKey, dplUuid),
      });
    },
  });
};
