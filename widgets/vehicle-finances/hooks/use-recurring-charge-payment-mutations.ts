"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { assetLedgerKeys } from "@/features/accounting/asset-ledger";
import { recurringChargesKeys } from "@/features/accounting/recurring-charges";
import {
  vehicleOwnershipFinancePayFinancePaymentRoute,
  vehicleOwnershipFinanceUnpayFinancePaymentRoute,
} from "@/shared/api/generated/vehicle-ownership-finance/vehicle-ownership-finance";
import type { VehicleFinancePaymentPay } from "@/shared/api/generated/models";

/**
 * Pay/unpay for payments produced by a vehicle-targeted recurring charge.
 * Same `/vehicle-finance-payments/{uuid}/pay` endpoint the ownership-finance
 * schedule uses (`use-finance-payment-mutations.ts`) — it's keyed by the
 * payment alone — but invalidates the charge's own payments list instead of
 * a finance schedule.
 */
function useInvalidateAfterRecurringChargePayment(recUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => {
    void queryClient.invalidateQueries({
      queryKey: recurringChargesKeys.payments(scopeKey, recUuid),
    });
    void queryClient.invalidateQueries({ queryKey: assetLedgerKeys.all(scopeKey) });
  };
}

export function usePayRecurringChargePaymentMutation(recUuid: string) {
  const invalidate = useInvalidateAfterRecurringChargePayment(recUuid);

  return useMutation({
    mutationFn: ({ paymentUuid, data }: { paymentUuid: string; data: VehicleFinancePaymentPay }) =>
      vehicleOwnershipFinancePayFinancePaymentRoute(paymentUuid, data),
    onSuccess: invalidate,
  });
}

export function useUnpayRecurringChargePaymentMutation(recUuid: string) {
  const invalidate = useInvalidateAfterRecurringChargePayment(recUuid);

  return useMutation({
    mutationFn: (paymentUuid: string) =>
      vehicleOwnershipFinanceUnpayFinancePaymentRoute(paymentUuid),
    onSuccess: invalidate,
  });
}
