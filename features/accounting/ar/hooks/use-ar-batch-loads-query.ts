import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { accountingArInvoicesListInvoices } from "@/shared/api/generated/accounting-—-ar-invoices/accounting-—-ar-invoices";
import { mergeFiltersJson } from "@/shared/ui/query-filters";
import { arBatchesKeys } from "../api/query-keys";
import type { AccountingArInvoicesListInvoicesParams } from "@/shared/api/generated/models";

export type ArBatchLoadsQueryParams = AccountingArInvoicesListInvoicesParams;

export type UseArBatchLoadsQueryOptions = {
  enabled?: boolean;
};

/** Querykit path for the invoice → batch relation, used to scope the list to one batch. */
const AR_INVOICE_BATCH_FILTER_FIELD = "batch.uuid";

const batchScopeFilter = (batchUuid: string) =>
  JSON.stringify({ [AR_INVOICE_BATCH_FILTER_FIELD]: { $eq: batchUuid } });

/**
 * The invoice lines on one batch.
 *
 * `GET /batches/{uuid}/loads` was retired — the lines now come from the
 * company-wide `GET /invoices` narrowed by `batch.uuid`. The scope clause is
 * merged **last** so it wins: a panel filter must never widen the list past the
 * batch it belongs to.
 *
 * Two consequences of the move, both deliberate:
 * - The cache key stays under `arBatchesKeys` even though the endpoint is now
 *   the invoices one. These rows are batch-scoped; filing them under
 *   `arInvoicesKeys` would make every attach/detach invalidation sweep the
 *   company-wide AR invoices board too.
 * - A batch uuid that doesn't resolve used to 404 (the batch was fetched
 *   first). A filter that matches nothing just returns an empty page, so an
 *   unknown or foreign batch now reads as "no lines" rather than an error.
 */
export const useArBatchLoadsQuery = (
  batchUuid: string | null,
  params: ArBatchLoadsQueryParams = {},
  opts?: UseArBatchLoadsQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(batchUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: arBatchesKeys.loadsList(scopeKey, batchUuid ?? "", params),
    queryFn: () =>
      accountingArInvoicesListInvoices({
        ...params,
        filters: mergeFiltersJson(params.filters ?? undefined, batchScopeFilter(batchUuid!)),
      }),
    enabled,
  });
};
