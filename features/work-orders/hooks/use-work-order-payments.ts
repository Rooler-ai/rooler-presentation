"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createQueryKeys } from "@/shared/api/create-query-keys";
import {
  workOrdersAddWorkOrderPayment,
  workOrdersDeleteWorkOrderPayment,
  workOrdersListWorkOrderPayments,
  workOrdersUpdateWorkOrderPayment,
} from "@/shared/api/generated/work-orders/work-orders";
import { useScopeKey } from "@/shared/tenancy";

import { workOrdersKeys } from "../api/query-keys";
import { uploadWorkOrderReceipt } from "../api/receipts";
import { WORK_ORDER_FILES_OWNER_TYPE } from "../model/payments";
import type { WorkOrderPaymentCreate, WorkOrderPaymentUpdate } from "../model/types";

/*
 * Payments to the shop (BAC-522). Every write invalidates the work orders root:
 * the backend re-derives `payment_status` and moves `amount_paid` /
 * `balance_due`, so the work order, its Activity (`payment_*` entries), the
 * boards and their status strip all change with the payment list.
 */

/** The work order's payments, newest `paid_on` first (the backend's order, unpaged). */
export function useWorkOrderPaymentsQuery(workOrderUuid: string) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: workOrdersKeys.payments(scopeKey, workOrderUuid),
    queryFn: () => workOrdersListWorkOrderPayments(workOrderUuid),
    enabled: Boolean(scopeKey && workOrderUuid),
  });
}

function useInvalidateWorkOrders() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: workOrdersKeys.all(scopeKey) });
}

export function useAddWorkOrderPaymentMutation(workOrderUuid: string) {
  const invalidate = useInvalidateWorkOrders();
  return useMutation({
    mutationFn: (body: WorkOrderPaymentCreate) =>
      workOrdersAddWorkOrderPayment(workOrderUuid, body),
    onSuccess: () => void invalidate(),
  });
}

export function useUpdateWorkOrderPaymentMutation(workOrderUuid: string) {
  const invalidate = useInvalidateWorkOrders();
  return useMutation({
    mutationFn: ({ paymentUuid, body }: { paymentUuid: string; body: WorkOrderPaymentUpdate }) =>
      workOrdersUpdateWorkOrderPayment(workOrderUuid, paymentUuid, body),
    onSuccess: () => void invalidate(),
  });
}

export function useDeleteWorkOrderPaymentMutation(workOrderUuid: string) {
  const invalidate = useInvalidateWorkOrders();
  return useMutation({
    mutationFn: (paymentUuid: string) =>
      workOrdersDeleteWorkOrderPayment(workOrderUuid, paymentUuid),
    onSuccess: () => void invalidate(),
  });
}

/*
 * The files feature's key shape (`["files", scope, "owner", type, uuid]`),
 * rebuilt here rather than imported — a feature may not import a feature — so a
 * receipt uploaded from the payment dialog shows on the Documents tab's tiles.
 */
const filesKeys = createQueryKeys("files");

/** Upload a payment's receipt to the work order's Receipts folder; resolves to its file uuid. */
export function useUploadWorkOrderReceiptMutation(workOrderUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadWorkOrderReceipt(workOrderUuid, file),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: filesKeys.sub(scopeKey, "owner", WORK_ORDER_FILES_OWNER_TYPE, workOrderUuid),
      }),
  });
}
