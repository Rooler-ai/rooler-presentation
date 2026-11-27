import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { accountingLedgerTransactionsCreateManual } from "@/shared/api/generated/accounting-—-ledger-transactions/accounting-—-ledger-transactions";
import type { ManualTransactionCreate } from "@/shared/api/generated/models";

import { transactionKeys } from "../api/query-keys";

export const useCreateTransactionMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: ManualTransactionCreate) => accountingLedgerTransactionsCreateManual(data),
    onSuccess: (created) => {
      queryClient.setQueryData(transactionKeys.detail(scopeKey, created.uuid), created);
      void queryClient.invalidateQueries({ queryKey: transactionKeys.all(scopeKey) });
    },
  });
};
