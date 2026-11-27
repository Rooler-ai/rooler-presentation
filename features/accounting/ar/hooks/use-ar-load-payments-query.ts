import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import {
  accountingArPaymentsListPayments,
  accountingArPaymentsGetPayment,
} from "@/shared/api/generated/accounting-—-ar-payments/accounting-—-ar-payments";
import { accountingSyncPollInterval, isAccountingSyncPending } from "@/entities/accounting-sync";
import { arLoadPaymentsKeys } from "../api/query-keys";
import type { AccountingArPaymentsListPaymentsParams } from "@/shared/api/generated/models";

export type ArLoadPaymentsQueryParams = AccountingArPaymentsListPaymentsParams;

export type UseArLoadPaymentQueryOptions = {
  enabled?: boolean;
};

export const useArLoadPaymentsQuery = (
  loadUuid: string | null,
  params: ArLoadPaymentsQueryParams = {},
) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: arLoadPaymentsKeys.list(scopeKey, loadUuid ?? "", params),
    queryFn: () => accountingArPaymentsListPayments(loadUuid!, params),
    enabled: Boolean(scopeKey) && Boolean(loadUuid),
    // One payment still on its way to the books keeps the whole list fresh.
    refetchInterval: (query) =>
      accountingSyncPollInterval(
        query.queryHash,
        query.state.data?.items?.find((payment) => isAccountingSyncPending(payment.accounting_sync))
          ?.accounting_sync,
      ),
  });
};

export const useArLoadPaymentQuery = (
  loadUuid: string | null,
  paymentUuid: string | null,
  opts?: UseArLoadPaymentQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(loadUuid) && Boolean(paymentUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: arLoadPaymentsKeys.detail(scopeKey, loadUuid ?? "", paymentUuid ?? ""),
    queryFn: () => accountingArPaymentsGetPayment(loadUuid!, paymentUuid!),
    enabled,
  });
};
