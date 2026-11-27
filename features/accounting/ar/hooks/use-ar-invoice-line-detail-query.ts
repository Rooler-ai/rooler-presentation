import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { accountingArInvoicesGetInvoiceDetailEndpoint } from "@/shared/api/generated/accounting-—-ar-invoices/accounting-—-ar-invoices";
import { accountingSyncPollInterval } from "@/entities/accounting-sync";
import { arBatchesKeys } from "../api/query-keys";

export type UseArInvoiceLineDetailQueryOptions = {
  enabled?: boolean;
};

/**
 * One invoice line, by its own uuid (`GET /invoices/{invoice_uuid}`).
 *
 * Replaces `GET /batches/{b}/loads/{l}`, which is gone. The identity change is
 * the feature, not a detail: the batch-scoped route could only answer for a
 * line already swept onto a batch, so a completed-but-unbatched load had no
 * readable invoice at all. This one answers from the moment the load completes
 * — `batch_uuid` / `batch_status` simply come back null until it is attached.
 *
 * Callers hold the uuid already: rows from the invoice list carry it, and the
 * load page reads it off `GET /loads/{uuid}/ar` (`invoice_uuid`).
 */
export const useArInvoiceLineDetailQuery = (
  invoiceUuid: string | null,
  opts?: UseArInvoiceLineDetailQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(invoiceUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: arBatchesKeys.invoiceDetail(scopeKey, invoiceUuid ?? ""),
    queryFn: () => accountingArInvoicesGetInvoiceDetailEndpoint(invoiceUuid!),
    enabled,
    refetchInterval: (query) =>
      accountingSyncPollInterval(query.queryHash, query.state.data?.accounting_sync),
  });
};
