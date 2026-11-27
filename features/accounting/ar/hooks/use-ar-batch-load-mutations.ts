import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import {
  accountingArBatchesAttachLoadsEndpoint,
  accountingArBatchesDetachLoadEndpoint,
  accountingArBatchesBulkUpdateLinesEndpoint,
  accountingArBatchesMarkLoadsDeliveredEndpoint,
  accountingArBatchesResendLoadsEndpoint,
  accountingArBatchesResendLoadsViaEmailEndpoint,
} from "@/shared/api/generated/accounting-—-ar-batches/accounting-—-ar-batches";
import {
  accountingArInvoicesRegenerateInvoiceEndpoint,
  accountingArInvoicesUpdateInvoiceEndpoint,
} from "@/shared/api/generated/accounting-—-ar-invoices/accounting-—-ar-invoices";
import { arBatchesKeys, arInvoicesKeys, arLoadsBoardRootKey } from "../api/query-keys";
import { registerArBatchPostingTask } from "../lib/ar-batch-posting-tasks";
import { broadcastArBatchChange } from "../lib/ar-batch-sync-channel";
import { invalidateArBatchPostingQueries } from "../lib/patch-ar-batch-posting-cache";
import {
  patchArBatchLoadDetailCache,
  patchArBatchLoadInListResponse,
} from "../lib/patch-ar-batch-load-line-cache";
import type {
  ArAttachLoadsRequest,
  ArBatchPostResponse,
  ArLoadUuidsRequest,
  ArResendViaEmailBody,
  ArInvoiceDetailRead,
  ArInvoiceLineUpdate,
  PageArInvoiceRead,
  ArBulkInvoiceLineUpdateRequest,
} from "@/shared/api/generated/models";

const invalidateBatchLoadsAndHeader = (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  batchUuid: string,
) => {
  void queryClient.invalidateQueries({
    queryKey: arBatchesKeys.loads(scopeKey, batchUuid),
  });
  void queryClient.invalidateQueries({
    queryKey: arBatchesKeys.invoiceDetails(scopeKey),
  });
  void queryClient.invalidateQueries({ queryKey: arBatchesKeys.detail(scopeKey, batchUuid) });
  void queryClient.invalidateQueries({ queryKey: arBatchesKeys.all(scopeKey) });
  broadcastArBatchChange(batchUuid);
};

export const useAttachLoadsToArBatchMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ batchUuid, data }: { batchUuid: string; data: ArAttachLoadsRequest }) =>
      accountingArBatchesAttachLoadsEndpoint(batchUuid, data),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(arBatchesKeys.detail(scopeKey, variables.batchUuid), updated);
      invalidateBatchLoadsAndHeader(queryClient, scopeKey, variables.batchUuid);
    },
  });
};

export const useDetachLoadFromArBatchMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ batchUuid, loadUuid }: { batchUuid: string; loadUuid: string }) =>
      accountingArBatchesDetachLoadEndpoint(batchUuid, loadUuid),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(arBatchesKeys.detail(scopeKey, variables.batchUuid), updated);
      invalidateBatchLoadsAndHeader(queryClient, scopeKey, variables.batchUuid);
      // The line re-enters the available pool and its load, stops and trip
      // become editable again — both live under the loads root, which this
      // feature addresses through its own aligned key (no cross-feature import).
      void queryClient.invalidateQueries({ queryKey: arLoadsBoardRootKey(scopeKey) });
    },
  });
};

export const useUpdateArBatchLoadLineMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      invoiceUuid,
      data,
    }: {
      /** The line's own uuid — `PATCH /batches/{b}/loads/{l}` was retired for it. */
      invoiceUuid: string;
      /**
       * Not sent; narrows which batch's caches are patched. Null for a line
       * that isn't on a batch — editable since direct billing shipped, and the
       * batch-scoped keys would address nothing.
       */
      batchUuid?: string | null;
      loadUuid: string;
      data: ArInvoiceLineUpdate;
    }) => accountingArInvoicesUpdateInvoiceEndpoint(invoiceUuid, data),
    onSuccess: (updatedLine, variables) => {
      queryClient.setQueryData<ArInvoiceDetailRead>(
        arBatchesKeys.invoiceDetail(scopeKey, variables.invoiceUuid),
        (old) => patchArBatchLoadDetailCache(old, updatedLine),
      );
      void queryClient.invalidateQueries({ queryKey: arInvoicesKeys.lists(scopeKey) });

      if (!variables.batchUuid) return;
      queryClient.setQueriesData<PageArInvoiceRead>(
        { queryKey: arBatchesKeys.loads(scopeKey, variables.batchUuid) },
        (old) => patchArBatchLoadInListResponse(old, variables.loadUuid, updatedLine),
      );
      invalidateBatchLoadsAndHeader(queryClient, scopeKey, variables.batchUuid);
    },
  });
};

/**
 * Force-rebuild an invoice's cached PDF (`POST /invoices/{uuid}/regenerate`).
 *
 * Editing a line normally invalidates its cached document on its own — except
 * once the invoice actually reached the factor, where the stored file is left
 * alone on purpose (the factor holds a specific document; swapping it out under
 * them on every later edit would be worse than a stale one). This is the
 * deliberate override for the case where the edit *was* the correction.
 *
 * Rebuilds only — nothing is re-sent to the factor. The cache is cleared at
 * once and assembly runs in the background, so the PDF is briefly unavailable.
 * 409 when the line has no batch (a pending invoice renders live, nothing is
 * cached) or its batch is `paid`.
 */
export const useRegenerateArInvoiceMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ invoiceUuid }: { invoiceUuid: string; batchUuid?: string | null }) =>
      accountingArInvoicesRegenerateInvoiceEndpoint(invoiceUuid),
    onSuccess: (_response, variables) => {
      void queryClient.invalidateQueries({
        queryKey: arBatchesKeys.invoiceDetail(scopeKey, variables.invoiceUuid),
      });
      if (variables.batchUuid) {
        invalidateBatchLoadsAndHeader(queryClient, scopeKey, variables.batchUuid);
      }
    },
  });
};

export const useBulkUpdateArBatchLoadsMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      batchUuid,
      data,
    }: {
      batchUuid: string;
      data: ArBulkInvoiceLineUpdateRequest;
    }) => accountingArBatchesBulkUpdateLinesEndpoint(batchUuid, data),
    onSuccess: (updatedRows, variables) => {
      if (updatedRows.length > 0) {
        const byLoadUuid = new Map(updatedRows.map((row) => [row.load.uuid, row]));

        queryClient.setQueriesData<PageArInvoiceRead>(
          { queryKey: arBatchesKeys.loads(scopeKey, variables.batchUuid) },
          (old) => {
            if (!old) return old;
            return {
              ...old,
              items: (old.items ?? []).map((item) => {
                const patch = byLoadUuid.get(item.load.uuid);
                return patch ? { ...item, ...patch } : item;
              }),
            };
          },
        );

        updatedRows.forEach((row) => {
          queryClient.setQueryData<ArInvoiceDetailRead>(
            arBatchesKeys.invoiceDetail(scopeKey, row.uuid),
            (old) => patchArBatchLoadDetailCache(old, row),
          );
        });
      }

      invalidateBatchLoadsAndHeader(queryClient, scopeKey, variables.batchUuid);
    },
  });
};

/**
 * Re-ship selected undelivered invoices from an already-posted batch
 * (`POST /batches/{uuid}/loads/resend`).
 *
 * Covers both ways a line can be undelivered — the invoice never rendered, or it
 * rendered and the upload didn't land. Missing PDFs are built first, then only
 * the selected invoices ship; no trigger CSV, since the factor was already
 * triggered by the original post. The batch sits in `posting` for the duration
 * and settles back to `posted`, or `delivery_failed` if something fails again.
 *
 * Returns the same envelope as `/post`, so progress rides the existing posting
 * task and SSE stream. 409 when the batch is posting/pending/paid or a selected
 * load already went out; 404 when a load isn't on the batch.
 */
export const useResendArBatchLoadsMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ batchUuid, data }: { batchUuid: string; data: ArLoadUuidsRequest }) =>
      accountingArBatchesResendLoadsEndpoint(batchUuid, data),
    onSuccess: async (response: ArBatchPostResponse, { batchUuid }) => {
      await invalidateArBatchPostingQueries(queryClient, scopeKey, batchUuid);
      invalidateBatchLoadsAndHeader(queryClient, scopeKey, batchUuid);
      const streamUrl = typeof response.stream_url === "string" ? response.stream_url.trim() : "";
      if (!streamUrl) return;
      registerArBatchPostingTask({
        id: batchUuid,
        batchUuid,
        streamUrl,
        title: "Resending AR invoices",
      });
    },
  });
};

/**
 * Re-ship selected undelivered invoices as a freshly composed email
 * (`POST /batches/{uuid}/loads/resend-via-email`).
 *
 * The email twin of `useResendArBatchLoadsMutation` — same validation, locking
 * and envelope (it reuses `resend_batch_loads` server-side, so the two can never
 * drift on eligibility), but the operator writes the subject and body for this
 * one dispatch and only the selected invoices are merged into the attachment.
 * Works even when the batch's stored transport is FTP/SFTP, and leaves that
 * transport untouched — the compose applies to this send alone.
 */
export const useResendArBatchLoadsViaEmailMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ batchUuid, data }: { batchUuid: string; data: ArResendViaEmailBody }) =>
      accountingArBatchesResendLoadsViaEmailEndpoint(batchUuid, data),
    onSuccess: async (response: ArBatchPostResponse, { batchUuid }) => {
      await invalidateArBatchPostingQueries(queryClient, scopeKey, batchUuid);
      invalidateBatchLoadsAndHeader(queryClient, scopeKey, batchUuid);
      const streamUrl = typeof response.stream_url === "string" ? response.stream_url.trim() : "";
      if (!streamUrl) return;
      registerArBatchPostingTask({
        id: batchUuid,
        batchUuid,
        streamUrl,
        title: "Resending AR invoices",
      });
    },
  });
};

/**
 * Mark selected undelivered lines as delivered without redelivering
 * (`POST /batches/{uuid}/loads/mark-delivered`).
 *
 * The escape hatch for invoices you handled yourself — downloaded the PDF,
 * emailed the factor by hand. Resolving the last failed line flips the batch
 * back to `posted`. Nothing is transmitted, so there is no posting stream: it
 * returns the updated batch directly.
 *
 * 409 when the batch is not posted/delivery_failed or a selected load was
 * already delivered.
 */
export const useMarkArBatchLoadsDeliveredMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ batchUuid, data }: { batchUuid: string; data: ArLoadUuidsRequest }) =>
      accountingArBatchesMarkLoadsDeliveredEndpoint(batchUuid, data),
    onSuccess: (updated, { batchUuid }) => {
      queryClient.setQueryData(arBatchesKeys.detail(scopeKey, batchUuid), updated);
      invalidateBatchLoadsAndHeader(queryClient, scopeKey, batchUuid);
    },
  });
};
