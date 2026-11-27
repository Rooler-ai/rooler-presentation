import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import { billStatementLinksApi } from "../api/bills-requests";
import { billStatementLinksKeys, billsKeys, billsBatchesKeys } from "../api/query-keys";
import type { BillStatementLinkCreate } from "@/shared/api/generated/models";

type Scope = { billUuid: string; batchUuid: string };

const invalidate = (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  { billUuid, batchUuid }: Scope,
) => {
  void queryClient.invalidateQueries({ queryKey: billStatementLinksKeys.all(scopeKey, billUuid) });
  void queryClient.invalidateQueries({ queryKey: billsKeys.detail(scopeKey, billUuid) });
  void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.detail(scopeKey, batchUuid) });
};

export function useBillStatementLinksQuery(billUuid: string) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: billStatementLinksKeys.list(scopeKey, billUuid),
    queryFn: () => billStatementLinksApi.list(billUuid),
    enabled: Boolean(scopeKey) && Boolean(billUuid),
  });
  return { ...query, rows: query.data ?? [] };
}

export function useCreateBillStatementLinkMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, data }: Scope & { data: BillStatementLinkCreate }) =>
      billStatementLinksApi.create(billUuid, data),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}

export function useDeleteBillStatementLinkMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, linkUuid }: Scope & { linkUuid: string }) =>
      billStatementLinksApi.remove(billUuid, linkUuid),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}
