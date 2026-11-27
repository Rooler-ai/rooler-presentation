import type { QueryClient } from "@tanstack/react-query";

import type { ScopeKey } from "@/shared/tenancy";

import { arBatchesKeys, arInvoicesKeys, arLoadFeesKeys } from "../api/query-keys";

export type InvalidateArLoadFeeCachesInput = {
  loadUuid: string;
  /** The line's own uuid — addresses its detail cache, batch or no batch. */
  invoiceUuid?: string | null;
  /**
   * Only narrows which batch's line list is refetched. The line detail no
   * longer needs it, and a pending line has none.
   */
  batchUuid?: string | null;
};

/**
 * A fee change moves the line's `invoiced_fees_total` / `billed_total`, so
 * every cached copy of that line is stale: its own fee list, its invoice
 * detail, the batch's line list, and the company-wide invoices board.
 */
export const invalidateArLoadFeeCaches = async (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  input: InvalidateArLoadFeeCachesInput,
) => {
  const { loadUuid, invoiceUuid, batchUuid } = input;
  const tasks: Promise<unknown>[] = [
    queryClient.invalidateQueries({
      queryKey: arLoadFeesKeys.all(scopeKey, loadUuid),
    }),
    queryClient.invalidateQueries({ queryKey: arInvoicesKeys.lists(scopeKey) }),
  ];

  if (invoiceUuid) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: arBatchesKeys.invoiceDetail(scopeKey, invoiceUuid),
      }),
    );
  }

  if (batchUuid) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: arBatchesKeys.loads(scopeKey, batchUuid),
      }),
    );
  }

  await Promise.all(tasks);
};
