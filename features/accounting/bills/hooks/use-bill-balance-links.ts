import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import { billBalanceLinksApi } from "../api/bills-requests";
import { billBalanceLinksKeys, billsKeys, billsBatchesKeys } from "../api/query-keys";
import type { BillBalanceLinkCreate } from "@/shared/api/generated/models";

type Scope = { billUuid: string; batchUuid: string };

const invalidate = (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  { billUuid, batchUuid }: Scope,
) => {
  void queryClient.invalidateQueries({ queryKey: billBalanceLinksKeys.all(scopeKey, billUuid) });
  void queryClient.invalidateQueries({ queryKey: billsKeys.detail(scopeKey, billUuid) });
  void queryClient.invalidateQueries({ queryKey: billsKeys.totals(scopeKey, billUuid) });
  void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.detail(scopeKey, batchUuid) });
};

export function useBillBalanceLinksQuery(billUuid: string) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: billBalanceLinksKeys.list(scopeKey, billUuid),
    queryFn: () => billBalanceLinksApi.list(billUuid),
    enabled: Boolean(scopeKey) && Boolean(billUuid),
  });
  return { ...query, rows: query.data ?? [] };
}

/** This bill's vendor's open balances and what each would contribute — what
 * the "apply a balance" picker lists. */
export function useBillBalanceCandidatesQuery(billUuid: string) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: billBalanceLinksKeys.candidates(scopeKey, billUuid),
    queryFn: () => billBalanceLinksApi.candidates(billUuid),
    enabled: Boolean(scopeKey) && Boolean(billUuid),
  });
  return { ...query, rows: query.data ?? [] };
}

export function useCreateBillBalanceLinkMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, data }: Scope & { data: BillBalanceLinkCreate }) =>
      billBalanceLinksApi.create(billUuid, data),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}

export function useDeleteBillBalanceLinkMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, linkUuid }: Scope & { linkUuid: string }) =>
      billBalanceLinksApi.remove(billUuid, linkUuid),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}
