"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { SendInvoiceRequest, SendStatusRequest } from "@/shared/api/generated/models";

import { ediLoadApi } from "../api/load";
import { ediLoadKeys, ediTransactionsKeys } from "../api/query-keys";

/**
 * Explicit action — nothing sends a 214 automatically. Idempotent per
 * milestone (`already_sent` on the next status-options read reflects it).
 */
export function useSendLoadStatusMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ loadUuid, data }: { loadUuid: string; data: SendStatusRequest }) =>
      ediLoadApi.sendLoadStatus(loadUuid, data),
    onSuccess: (_result, { loadUuid }) => {
      void queryClient.invalidateQueries({
        queryKey: ediLoadKeys.statusOptions(scopeKey, loadUuid),
      });
      void queryClient.invalidateQueries({ queryKey: ediLoadKeys.timeline(scopeKey, loadUuid) });
      void queryClient.invalidateQueries({ queryKey: ediTransactionsKeys.all(scopeKey) });
    },
  });
}

/**
 * Explicit action, deliberately outside the AR send pipeline. Exported for
 * the Phase-2 embed into the AR batch-load detail view — no UI entry point
 * wires this yet (see docs/guides/edi.md and the EDI module plan).
 */
export function useSendInvoiceMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      arBatchLoadUuid,
      data,
    }: {
      arBatchLoadUuid: string;
      data: SendInvoiceRequest;
    }) => ediLoadApi.sendInvoiceDocument(arBatchLoadUuid, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ediTransactionsKeys.all(scopeKey) });
    },
  });
}
