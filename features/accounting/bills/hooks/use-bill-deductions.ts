import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import { billDeductionsApi } from "../api/bills-requests";
import {
  billDeductionsKeys,
  billsKeys,
  billsBatchesKeys,
  billUnbilledCandidatesKeys,
} from "../api/query-keys";
import type { BillDeductionCreate, BillDeductionUpdate } from "@/shared/api/generated/models";

type Scope = { billUuid: string; batchUuid: string };

const invalidate = (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  { billUuid, batchUuid }: Scope,
) => {
  void queryClient.invalidateQueries({ queryKey: billDeductionsKeys.all(scopeKey, billUuid) });
  void queryClient.invalidateQueries({ queryKey: billsKeys.detail(scopeKey, billUuid) });
  void queryClient.invalidateQueries({ queryKey: billsBatchesKeys.detail(scopeKey, batchUuid) });
  // Attaching/detaching moves a row in or out of this list too.
  void queryClient.invalidateQueries({
    queryKey: billUnbilledCandidatesKeys.all(scopeKey, billUuid),
  });
};

export function useBillDeductionsQuery(billUuid: string) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: billDeductionsKeys.list(scopeKey, billUuid),
    queryFn: () => billDeductionsApi.list(billUuid),
    enabled: Boolean(scopeKey) && Boolean(billUuid),
  });
  return { ...query, rows: query.data ?? [] };
}

export function useCreateBillDeductionMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, data }: Scope & { data: BillDeductionCreate }) =>
      billDeductionsApi.create(billUuid, data),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}

export function useUpdateBillDeductionMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({
      billUuid,
      dedUuid,
      data,
    }: Scope & { dedUuid: string; data: BillDeductionUpdate }) =>
      billDeductionsApi.update(billUuid, dedUuid, data),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}

export function useDeleteBillDeductionMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, dedUuid }: Scope & { dedUuid: string }) =>
      billDeductionsApi.remove(billUuid, dedUuid),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}

/** Put an unbilled (never-swept or detached) deduction onto this bill. */
export function useAttachBillDeductionMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ billUuid, dedUuid }: Scope & { dedUuid: string }) =>
      billDeductionsApi.attach(billUuid, dedUuid),
    onSuccess: (_r, scope) => invalidate(queryClient, scopeKey, scope),
  });
}
