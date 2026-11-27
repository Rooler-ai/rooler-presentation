"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { accountingBillsListBills } from "@/shared/api/generated/accounting-—-bills/accounting-—-bills";
import {
  workOrdersLinkWorkOrderBill,
  workOrdersListWorkOrderBills,
  workOrdersUnlinkWorkOrderBill,
} from "@/shared/api/generated/work-orders/work-orders";
import { useScopeKey } from "@/shared/tenancy";

import { workOrdersKeys } from "../api/query-keys";

/**
 * The bills the work order is on (BAC-522): the shop bills linked to it first
 * (`link: work_order` — several since backend c95d9301: a supplemental invoice,
 * a statement covering several work orders), then the bills its vendor shares
 * landed on, each once. Under the work orders root, so a link or an unlink
 * refreshes it.
 */
export function useWorkOrderBillsQuery(workOrderUuid: string) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: workOrdersKeys.bills(scopeKey, workOrderUuid),
    queryFn: () => workOrdersListWorkOrderBills(workOrderUuid),
    enabled: Boolean(scopeKey && workOrderUuid),
  });
}

/*
 * Link / unlink a shop bill. The backend re-derives `payment_status` (with no
 * payments the linked bills decide it), moves the work order's `bill` (the
 * first linked one) and logs `bill_linked` / `bill_unlinked`, so the work
 * orders root is invalidated: the work order, its bills and activity, the
 * boards.
 */

/** Link one more shop bill (`POST …/bills`, idempotent); the answer is the bills list. */
export function useLinkWorkOrderBillMutation(workOrderUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (billUuid: string) =>
      workOrdersLinkWorkOrderBill(workOrderUuid, { bill_uuid: billUuid }),
    onSuccess: (bills) => {
      queryClient.setQueryData(workOrdersKeys.bills(scopeKey, workOrderUuid), bills);
      void queryClient.invalidateQueries({ queryKey: workOrdersKeys.all(scopeKey) });
    },
  });
}

/** Unlink a shop bill (`DELETE …/bills/{bill_uuid}`); vendor-share bills can't be unlinked. */
export function useUnlinkWorkOrderBillMutation(workOrderUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (billUuid: string) => workOrdersUnlinkWorkOrderBill(workOrderUuid, billUuid),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: workOrdersKeys.all(scopeKey) }),
  });
}

/** One page of the Link bill dialog's results — enough to pick from; the search narrows. */
const BILL_OPTIONS_LIMIT = 25;

/**
 * The Link bill dialog's search over every bill of the selection
 * (`GET /accounting/bills`, needs `bills:read`), newest bill date first (the
 * backend's own order — no `sort` is sent, so a field query-config doesn't
 * declare sortable can't turn the search into a 422);
 * `vendorUuid` keeps it to one vendor's bills (the shop's, by default).
 */
export function useBillOptionsQuery({
  search,
  vendorUuid,
  enabled = true,
}: {
  search: string;
  vendorUuid: string | null;
  enabled?: boolean;
}) {
  const scopeKey = useScopeKey();
  const params = {
    search: search.trim() || undefined,
    filters: vendorUuid ? JSON.stringify({ "vendor.uuid": { $eq: vendorUuid } }) : undefined,
    limit: BILL_OPTIONS_LIMIT,
  };
  return useQuery({
    queryKey: workOrdersKeys.billOptions(scopeKey, params),
    queryFn: () => accountingBillsListBills(params),
    enabled: Boolean(scopeKey) && enabled,
    placeholderData: enabled ? keepPreviousData : undefined,
  });
}
