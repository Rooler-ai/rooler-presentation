import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { accountingSyncPollInterval } from "@/entities/accounting-sync";
import { billsApi, type BillsListInBatchParams } from "../api/bills-requests";
import { billsBatchesKeys, billsKeys } from "../api/query-keys";
import { mapBillToRow, type BillRow } from "../model/bill";

export type BillsQueryParams = BillsListInBatchParams;

const PAGE_SIZE = 50;

/** Infinite list of bills inside a batch. */
export function useInfiniteBillsQuery(batchUuid: string | null, params: BillsQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: billsBatchesKeys.billsList(scopeKey, batchUuid ?? "", params),
    queryFn: ({ pageParam = 1 }) =>
      billsApi.listInBatch(batchUuid!, {
        ...params,
        page: pageParam as number,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && Boolean(batchUuid),
  });

  const rows: BillRow[] = useFlattenInfinitePages(query.data?.pages, (p) =>
    (p.items ?? []).map(mapBillToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta.total ?? 0,
    hasNext: query.hasNextPage,
  };
}

/** A single bill with its children inline. */
export function useBillQuery(billUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: billsKeys.detail(scopeKey, billUuid ?? ""),
    queryFn: () => billsApi.get(billUuid!),
    enabled: Boolean(scopeKey) && Boolean(billUuid),
    refetchInterval: (query) =>
      accountingSyncPollInterval(query.queryHash, query.state.data?.accounting_sync),
  });
}

/** Numbers-only totals, including the vendor's open standing balances
 * (`open_balances`) — used to label the balance-candidates picker with real
 * account names, which the candidates endpoint itself doesn't carry. */
export function useBillTotalsQuery(billUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: billsKeys.totals(scopeKey, billUuid ?? ""),
    queryFn: () => billsApi.totals(billUuid!),
    enabled: Boolean(scopeKey) && Boolean(billUuid),
  });
}
