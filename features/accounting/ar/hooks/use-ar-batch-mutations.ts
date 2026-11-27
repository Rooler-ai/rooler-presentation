"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { useScopeKey } from "@/shared/tenancy";
import type {
  ArBatchCreate,
  ArBatchPostResponse,
  ArBatchPostViaEmailBody,
  ArBatchPostViaEmailResponse,
  ArBatchMarkPaidRequest,
  ArBatchRead,
  ArBatchSummaryRead,
  ArBatchUpdate,
  PageArBatchSummaryRead,
} from "@/shared/api/generated/models";

import {
  accountingArBatchesCreateBatch,
  accountingArBatchesUpdateBatch,
  accountingArBatchesDeleteBatch,
  accountingArBatchesMarkBatchAsInvoiced,
  accountingArBatchesMarkBatchAsPaid,
  accountingArBatchesPostBatchEndpoint,
  accountingArBatchesPostBatchViaEmailEndpoint,
  accountingArBatchesRecallBatchEndpoint,
} from "@/shared/api/generated/accounting-—-ar-batches/accounting-—-ar-batches";
import { arBatchesKeys } from "../api/query-keys";
import { registerArBatchPostingTask } from "../lib/ar-batch-posting-tasks";
import { broadcastArBatchChange } from "../lib/ar-batch-sync-channel";
import { invalidateArBatchPostingQueries } from "../lib/patch-ar-batch-posting-cache";
import { arBatchReadToSummary } from "../model/ar-batch";

const patchBatchSummaryInList = (
  response: PageArBatchSummaryRead,
  summary: ArBatchSummaryRead,
): PageArBatchSummaryRead => ({
  ...response,
  items: (response.items ?? []).map((item) =>
    item.uuid === summary.uuid ? { ...item, ...summary } : item,
  ),
});

export const useCreateArBatchMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: ArBatchCreate) => accountingArBatchesCreateBatch(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: arBatchesKeys.all(scopeKey),
      });
    },
  });
};

export const useUpdateArBatchMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ batchUuid, data }: { batchUuid: string; data: ArBatchUpdate }) =>
      accountingArBatchesUpdateBatch(batchUuid, data),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(arBatchesKeys.detail(scopeKey, variables.batchUuid), updated);
      const summary = arBatchReadToSummary(updated);
      queryClient.setQueriesData(
        { queryKey: arBatchesKeys.lists(scopeKey) },
        (old: PageArBatchSummaryRead | undefined) =>
          old ? patchBatchSummaryInList(old, summary) : old,
      );
      void queryClient.invalidateQueries({
        queryKey: arBatchesKeys.all(scopeKey),
      });
      broadcastArBatchChange(variables.batchUuid);
    },
  });
};

export const useDeleteArBatchMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (batchUuid: string) => accountingArBatchesDeleteBatch(batchUuid),
    onSuccess: (_void, batchUuid) => {
      queryClient.removeQueries({ queryKey: arBatchesKeys.detail(scopeKey, batchUuid) });
      queryClient.removeQueries({
        queryKey: arBatchesKeys.loads(scopeKey, batchUuid),
      });
      void queryClient.invalidateQueries({
        queryKey: arBatchesKeys.all(scopeKey),
      });
      broadcastArBatchChange(batchUuid);
    },
  });
};

/**
 * `POST /batches/{uuid}/mark-as-paid` — the only user-initiated batch status action.
 * (It replaced `PATCH /status`: there is no `partially_paid` batch status any more, partial
 * payment lives on the load line as `short_paid`.) `sync_loads` also settles every active
 * load line; leave it false to keep `short_paid` lines as they are.
 */
export const useMarkArBatchAsPaidMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  const invalidateBatchQueries = useCallback(
    async (batchUuid: string) => {
      await invalidateArBatchPostingQueries(queryClient, scopeKey, batchUuid);
    },
    [queryClient, scopeKey],
  );

  return useMutation<ArBatchRead, unknown, { batchUuid: string; body?: ArBatchMarkPaidRequest }>({
    mutationFn: ({ batchUuid, body }) => accountingArBatchesMarkBatchAsPaid(batchUuid, body),
    onSuccess: async (updated, variables) => {
      queryClient.setQueryData(arBatchesKeys.detail(scopeKey, variables.batchUuid), updated);
      const summary = arBatchReadToSummary(updated);
      queryClient.setQueriesData(
        { queryKey: arBatchesKeys.lists(scopeKey) },
        (old: PageArBatchSummaryRead | undefined) =>
          old ? patchBatchSummaryInList(old, summary) : old,
      );
      await invalidateBatchQueries(variables.batchUuid);
      broadcastArBatchChange(variables.batchUuid);
    },
  });
};

export const usePostArBatchMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (batchUuid: string) => accountingArBatchesPostBatchEndpoint(batchUuid),
    onSuccess: async (data: ArBatchPostResponse, batchUuid) => {
      await invalidateArBatchPostingQueries(queryClient, scopeKey, batchUuid);
      broadcastArBatchChange(batchUuid);
      const streamUrl = typeof data.stream_url === "string" ? data.stream_url.trim() : "";
      if (!streamUrl) {
        showErrorToast("Posting stream URL is missing from the server response.");
        return;
      }
      registerArBatchPostingTask({
        id: batchUuid,
        batchUuid,
        streamUrl,
        title: "Posting AR batch",
      });
    },
  });
};

/**
 * Invoice a pending batch without shipping it anywhere
 * (`POST /batches/{uuid}/mark-as-invoiced`).
 *
 * Renders every load's invoice PDF and closes the batch out as `posted` with no
 * FTP/SFTP or email transport — for invoices that leave by a route the system
 * doesn't drive. Same response envelope as `/post`, so it registers the very
 * same posting task and SSE stream; the progress UI needs no special case.
 *
 * 409 unless the batch is `pending`; 422 when it has no active loads. Both come
 * back as a toast from the caller.
 */
export const useMarkArBatchAsInvoicedMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (batchUuid: string) => accountingArBatchesMarkBatchAsInvoiced(batchUuid),
    onSuccess: async (data: ArBatchPostResponse, batchUuid) => {
      await invalidateArBatchPostingQueries(queryClient, scopeKey, batchUuid);
      broadcastArBatchChange(batchUuid);
      const streamUrl = typeof data.stream_url === "string" ? data.stream_url.trim() : "";
      if (!streamUrl) {
        showErrorToast("Posting stream URL is missing from the server response.");
        return;
      }
      registerArBatchPostingTask({
        id: batchUuid,
        batchUuid,
        streamUrl,
        title: "Invoicing AR batch",
      });
    },
  });
};

export const usePostArBatchViaEmailMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ batchUuid, body }: { batchUuid: string; body: ArBatchPostViaEmailBody }) =>
      accountingArBatchesPostBatchViaEmailEndpoint(batchUuid, body),
    onSuccess: async (data: ArBatchPostViaEmailResponse, { batchUuid }) => {
      await invalidateArBatchPostingQueries(queryClient, scopeKey, batchUuid);
      broadcastArBatchChange(batchUuid);
      const streamUrl = typeof data.stream_url === "string" ? data.stream_url.trim() : "";
      const taskId = typeof data.task_id === "string" ? data.task_id.trim() : "";
      if (!streamUrl || !taskId) {
        showErrorToast("Posting stream URL is missing from the server response.");
        return;
      }
      registerArBatchPostingTask({
        id: taskId,
        batchUuid,
        streamUrl,
        streamTaskId: taskId,
        title: "Posting AR batch (email)",
      });
    },
  });
};

export const useRecallArBatchMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (batchUuid: string) => accountingArBatchesRecallBatchEndpoint(batchUuid),
    onSuccess: async (_updated, batchUuid) => {
      await invalidateArBatchPostingQueries(queryClient, scopeKey, batchUuid);
      broadcastArBatchChange(batchUuid);
    },
  });
};
