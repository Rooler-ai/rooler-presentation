"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { assetLedgerKeys } from "@/features/accounting/asset-ledger";
import {
  vehicleOwnershipFinancePayFinancePaymentRoute,
  vehicleOwnershipFinanceUnpayFinancePaymentRoute,
} from "@/shared/api/generated/vehicle-ownership-finance/vehicle-ownership-finance";
import type { VehicleFinancePaymentPay } from "@/shared/api/generated/models";

import { vehicleFinanceScheduleKeys } from "../model/keys";

/**
 * Both mutations invalidate the asset ledger alongside the schedule: a
 * payment posting or reversing moves `direct_cost.finance_payments` on the
 * vehicle's ledger row.
 */
function useInvalidateAfterPayment(financeUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => {
    void queryClient.invalidateQueries({
      queryKey: vehicleFinanceScheduleKeys.schedule(scopeKey, financeUuid),
    });
    void queryClient.invalidateQueries({ queryKey: assetLedgerKeys.all(scopeKey) });
  };
}

/** Marks one row paid — posts the company expense unless `post_expense` is false. */
export function usePayFinancePaymentMutation(financeUuid: string) {
  const invalidate = useInvalidateAfterPayment(financeUuid);

  return useMutation({
    mutationFn: ({ paymentUuid, data }: { paymentUuid: string; data: VehicleFinancePaymentPay }) =>
      vehicleOwnershipFinancePayFinancePaymentRoute(paymentUuid, data),
    onSuccess: invalidate,
  });
}

/** Undoes a payment — removes its ledger entry and returns the row to pending. */
export function useUnpayFinancePaymentMutation(financeUuid: string) {
  const invalidate = useInvalidateAfterPayment(financeUuid);

  return useMutation({
    mutationFn: (paymentUuid: string) =>
      vehicleOwnershipFinanceUnpayFinancePaymentRoute(paymentUuid),
    onSuccess: invalidate,
  });
}
