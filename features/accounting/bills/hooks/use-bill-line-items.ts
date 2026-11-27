import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import { billLineItemsApi } from "../api/bills-requests";
import {
  billLineItemsKeys,
  billsKeys,
  billsBatchesKeys,
  billUnbilledCandidatesKeys,
} from "../api/query-keys";
import type { BillLineItemCreate, BillLineItemUpdate } from "@/shared/api/generated/models";

type Scope = { billUuid: string; batchUuid: string };

const invalidate = (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  { billUuid, batchUuid }: Scope,
) => {
  void queryClient.invalidateQueries({ queryKey: billLineItemsKeys.all(scopeKey, billUuid) });
  void queryClient.invalidateQueries({ queryKey: billsKeys.detail(scopeKey, billUuid) });
  void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.detail(scopeKey, batchUuid) });
  // Attaching/detaching moves a row in or out of this list too.
  void queryClient.invalidateQueries({
    queryKey: billUnbilledCandidatesKeys.all(scopeKey, billUuid),
  });
};

export function useBillLineItemsQuery(billUuid: string) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: billLineItemsKeys.list(scopeKey, billUuid),
    queryFn: () => billLineItemsApi.list(billUuid),
    enabled: Boolean(scopeKey) && Boolean(billUuid),
  });
  return { ...query, rows: query.data ?? [] };
}

export function useCreateBillLineItemMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, data }: Scope & { data: BillLineItemCreate }) =>
      billLineItemsApi.create(billUuid, data),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}

export function useUpdateBillLineItemMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({
      billUuid,
      itemUuid,
      data,
    }: Scope & { itemUuid: string; data: BillLineItemUpdate }) =>
      billLineItemsApi.update(billUuid, itemUuid, data),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}

export function useDeleteBillLineItemMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, itemUuid }: Scope & { itemUuid: string }) =>
      billLineItemsApi.remove(billUuid, itemUuid),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}

/** Put an unbilled (never-swept or detached) line item onto this bill. */
export function useAttachBillLineItemMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, itemUuid }: Scope & { itemUuid: string }) =>
      billLineItemsApi.attach(billUuid, itemUuid),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}
