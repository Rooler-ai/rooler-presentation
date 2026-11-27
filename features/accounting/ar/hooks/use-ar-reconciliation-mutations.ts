"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  accountingArReconciliationCreateReconciliationRun,
  accountingArReconciliationDeleteReconciliationRun,
  accountingArReconciliationDownloadReconciliationSummary,
  accountingArReconciliationMarkReconciled,
  accountingArReconciliationPostReconciliationRun,
  accountingArReconciliationRemoveFromReconciliation,
  accountingArReconciliationUnmarkReconciled,
  accountingArReconciliationUploadSourceFile,
} from "@/shared/api/generated/accounting-—-ar-reconciliation/accounting-—-ar-reconciliation";
import type {
  ArReconciliationCreate,
  ArReconciliationReviewSelection,
} from "@/shared/api/generated/models";
import { saveObjectUrl } from "@/shared/lib";

import { arBatchesKeys, arInvoicesKeys, arReconciliationsKeys } from "../api/query-keys";

/** Start a draft run. Nothing about any invoice changes, so only the runs list is stale. */
export const useCreateArReconciliationMutation = () => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: ArReconciliationCreate) =>
      accountingArReconciliationCreateReconciliationRun(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: arReconciliationsKeys.lists(scopeKey) });
    },
  });
};

export interface UploadArReconciliationReportVariables {
  runUuid: string;
  file: File;
  /**
   * JSON naming the report's columns (`{"amount": "Remitted", "invoice_ref": "Ref"}`) —
   * the retry after a `422 reconciliation_file_unreadable`. Omitted fields are detected.
   */
  columnMapping?: string;
}

/**
 * Read the payer's report into a run. Re-imports update rows by content and re-derive
 * the matching, so the run's header, lines and report rows are all stale afterwards.
 */
export const useUploadArReconciliationReportMutation = () => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ runUuid, file, columnMapping }: UploadArReconciliationReportVariables) =>
      accountingArReconciliationUploadSourceFile(runUuid, {
        file,
        column_mapping: columnMapping ?? null,
      }),
    onSuccess: (response, { runUuid }) => {
      queryClient.setQueryData(
        arReconciliationsKeys.detail(scopeKey, runUuid),
        response.reconciliation,
      );
      void queryClient.invalidateQueries({ queryKey: arReconciliationsKeys.all(scopeKey) });
    },
  });
};

/**
 * Apply the run: payments recorded, invoice statuses moved. That reaches past the run —
 * the invoices board and the batches whose invoices just settled read those statuses.
 */
export const usePostArReconciliationMutation = (runUuid: string) => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => accountingArReconciliationPostReconciliationRun(runUuid),
    onSuccess: (run) => {
      queryClient.setQueryData(arReconciliationsKeys.detail(scopeKey, runUuid), run);
      void queryClient.invalidateQueries({ queryKey: arReconciliationsKeys.all(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: arInvoicesKeys.all(scopeKey) });
      // The batch details sit under the scoped root too, so an open batch page
      // sees its invoices' new statuses from this one sweep.
      void queryClient.invalidateQueries({ queryKey: arBatchesKeys.all(scopeKey) });
    },
  });
};

const REVIEW_ACTIONS = {
  mark: accountingArReconciliationMarkReconciled,
  unmark: accountingArReconciliationUnmarkReconciled,
  remove: accountingArReconciliationRemoveFromReconciliation,
} as const;

/** What the review screen does to the selected invoice lines / report rows of a draft. */
export type ArReconciliationReviewAction = keyof typeof REVIEW_ACTIONS;

/**
 * Mark / unmark as reconciled, or remove from the run — one bulk call on the selected
 * lines and report rows. Each answers with the run detail (its counts and totals moved),
 * and the lines / report rows under it are stale: a marked row reads `reconciled_at`, a
 * removed one is gone, and a report row that paid a removed line becomes payment-only.
 * Drafts only (409); a uuid not in the run is a 404 and nothing is written.
 */
export const useArReconciliationReviewMutation = (runUuid: string) => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      action,
      selection,
    }: {
      action: ArReconciliationReviewAction;
      selection: ArReconciliationReviewSelection;
    }) => REVIEW_ACTIONS[action](runUuid, selection),
    onSuccess: (run) => {
      queryClient.setQueryData(arReconciliationsKeys.detail(scopeKey, runUuid), run);
      // The detail key prefixes its lines and report rows, so this refreshes both grids.
      void queryClient.invalidateQueries({
        queryKey: arReconciliationsKeys.detail(scopeKey, runUuid),
      });
      void queryClient.invalidateQueries({ queryKey: arReconciliationsKeys.lists(scopeKey) });
    },
  });
};

/** Discard a draft. Posted runs are the record of a payment and cannot be deleted. */
export const useDeleteArReconciliationMutation = () => {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (runUuid: string) => accountingArReconciliationDeleteReconciliationRun(runUuid),
    // Only the list: the page that deleted the run is leaving, and dropping its detail
    // query while still mounted would refetch it into a "not found" flash first.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: arReconciliationsKeys.lists(scopeKey) });
    },
  });
};

/**
 * The summary spreadsheet, generated on request — drafts included. Fetched as a blob:
 * the generated client types it `unknown` and would otherwise parse the xlsx as JSON.
 */
export const useDownloadArReconciliationSummaryMutation = () =>
  useMutation({
    mutationFn: async ({ runUuid, number }: { runUuid: string; number: number }) => {
      const blob = (await accountingArReconciliationDownloadReconciliationSummary(runUuid, {
        responseType: "blob",
      })) as Blob;
      const url = URL.createObjectURL(blob);
      try {
        saveObjectUrl(url, `reconciliation-${number}-summary.xlsx`);
      } finally {
        URL.revokeObjectURL(url);
      }
    },
  });
