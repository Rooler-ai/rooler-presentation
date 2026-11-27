"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { accountingLedgerTransactionsList } from "@/shared/api/generated/accounting-—-ledger-transactions/accounting-—-ledger-transactions";
import type {
  AccountingLedgerTransactionsListParams,
  AppAccountingLedgerResponsesLedgerTransactionSummary as TransactionSummary,
} from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";

import { transactionKeys } from "../api/query-keys";

/**
 * Public params accepted by the hook. Adds a domain-level `direction` field
 * (in/out) that the table toolbar switches on — the generated client now
 * routes it through the unified `filters` JSON envelope. `filters` is also
 * accepted as a pass-through so the QueryFilterPanel can add rules (panel
 * wins on key conflict).
 */
export type TransactionsQueryParams = Omit<
  AccountingLedgerTransactionsListParams,
  "page" | "filters"
> & {
  direction?: string;
  filters?: string | null;
};

const buildTransactionsFilters = (params: TransactionsQueryParams): string | undefined => {
  const obj: Record<string, { $eq: string }> = {};
  if (params.direction) obj.direction = { $eq: params.direction };
  return Object.keys(obj).length ? JSON.stringify(obj) : undefined;
};

/**
 * Infinite list of ledger transactions flattened into table rows. The endpoint
 * returns the unified `{ items, meta }` envelope; pages are advanced by `page`
 * (1-based) and the next cursor is `meta.page + 1` while still below `meta.total`.
 */
export const useInfiniteTransactionsQuery = (params: TransactionsQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const internal = buildTransactionsFilters(params);
  const filters = mergeFiltersJson(internal, params.filters);
  const { direction: _direction, limit: _limit, filters: _externalFilters, ...rest } = params;
  void _direction;
  void _limit;
  void _externalFilters;

  const query = useInfiniteQuery({
    queryKey: transactionKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      accountingLedgerTransactionsList({
        ...rest,
        filters,
        page: pageParam as number,
        limit,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: TransactionSummary[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );

  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};
