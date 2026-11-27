"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/components/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/shared/ui/components/resizable";
import { Tabs, TabsContent } from "@/shared/ui/components/tabs";
import { useScopedHref } from "@/shared/tenancy";

import type { ArBatchSummaryRead } from "@/shared/api/generated/models";
import { useArBatchPostingStreamBatchUuids } from "../lib/ar-batch-posting-tasks";
import { isArBatchPostingStreamActive } from "../lib/ar-batch-posting-stream-ui";
import { useArBatchSyncSubscriber } from "../lib/ar-batch-sync-channel";
import { formatArMoney } from "../lib/formatters";
import { ArBatchStatusBadge, getArBatchStatusAccentVar } from "./ar-batch-status-badge";
import { useArBatchesQuery } from "../hooks/use-ar-batches-query";
import { ArBatchLoadsPanel, type ArBatchResendLinesContext } from "./ar-batch-loads-panel";
import type { ArBatchSendToPostingContext } from "./ar-batch-toolbar-actions";

export interface ArBatchesTableProps {
  batchesPageSize?: number;
  loadsPageSize?: number;
  secondaryContent?: React.ReactNode;
  /**
   * Export the open batch. Threaded through from the host because `features/data-export` is
   * off-limits to `features/accounting` (FSD sibling rule); this table only knows which
   * batch is selected. Omit to hide the export action.
   */
  onExportBatch?: (batchUuid: string) => void;
  isExportDisabled?: boolean;
  /**
   * When set, clicking "Send to Posting" on a pending batch calls this with the batch UUID
   * and a callback that runs the standard `/post` mutation (SSE unchanged). Use for an
   * interstitial (e.g. email) before posting.
   */
  onSendToPosting?: (ctx: ArBatchSendToPostingContext) => void;
  /**
   * When set, Resend on a `delivery_failed` batch calls this instead of acting, so the
   * host can ask how (transport or a freshly composed email). Same threading as
   * `onSendToPosting` — the dialog lives in the widget layer, this table only relays.
   */
  onResendLines?: (ctx: ArBatchResendLinesContext) => void;
  /**
   * When posting is started outside the table's direct `/post` button (e.g. post-via-email),
   * pass the batch UUID so the list keeps the same short pending→status polling as `continueWithDirectPost`.
   */
  externalAwaitPostingPendingUuid?: string | null;
  onExternalAwaitPostingPendingConsumed?: () => void;
}

interface QueryErrorAlertProps {
  error: unknown;
  isFetching: boolean;
  fallbackMessage: string;
  onRetry: () => void;
}

/** Poll list briefly after Send to Posting until the server leaves `pending` (no optimistic status). */
const BATCH_LIST_STATUS_SYNC_MS = 2500;

/**
 * For Review holds the batches that still need someone to act on them. A `paid` batch
 * is settled and lives in Batch history instead. `$ne` (rather than an `$in` of the
 * other six statuses) keeps any status added later visible here by default.
 */
const AR_FOR_REVIEW_BATCH_FILTERS = JSON.stringify({ status: { $ne: "paid" } });

function QueryErrorAlert({ error, isFetching, fallbackMessage, onRetry }: QueryErrorAlertProps) {
  const errorMessage = getApiErrorMessage(error, fallbackMessage);

  return (
    <div
      role="alert"
      className="flex shrink-0 flex-col gap-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-destructive">{errorMessage}</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={isFetching}>
        {isFetching ? "Retrying..." : "Retry"}
      </Button>
    </div>
  );
}

const BatchSelectorCard = React.memo(function BatchSelectorCard({
  batch,
  selected,
  onSelect,
  showPostingDots,
}: {
  batch: ArBatchSummaryRead;
  selected: boolean;
  onSelect: () => void;
  showPostingDots: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      // The status accent (orange while moving, green once paid) drives both rings, so it
      // rides along as a custom property — `:hover` can't be expressed in an inline style.
      style={{ "--batch-accent": getArBatchStatusAccentVar(batch.status) } as React.CSSProperties}
      className={cn(
        "flex w-58 shrink-0 flex-col gap-1 rounded-xl bg-surface-secondary p-3 text-left transition-shadow",
        // Ring is an inset shadow, not a border: a 2px selected ring then costs no extra
        // layout box, so the row doesn't shift as the selection moves. `bg-surface-secondary`
        // is too close to the hover fill to read, so hover rings instead of filling — in a
        // faded wash of the batch's own accent, so it previews the accent the ring commits to.
        selected
          ? "shadow-[inset_0_0_0_2px_var(--batch-accent)]"
          : "shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--batch-accent)_45%,transparent)]",
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <p className="truncate text-base font-semibold text-label">
          {formatArMoney(batch.total_amount)}
        </p>
        <ArBatchStatusBadge status={batch.status} showPostingDots={showPostingDots} />
      </div>
      <div className="flex w-full items-end justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1 text-sm text-label-secondary">
          <span className="truncate">{batch.reference_number ?? "Untitled batch"}</span>
        </p>
        <span className="shrink-0 text-xs text-label-tertiary">{batch.load_count} loads</span>
      </div>
    </button>
  );
});

export function ArBatchesTable({
  batchesPageSize = 50,
  loadsPageSize = 100,
  secondaryContent,
  onExportBatch,
  isExportDisabled,
  onSendToPosting,
  onResendLines,
  externalAwaitPostingPendingUuid = null,
  onExternalAwaitPostingPendingConsumed,
}: ArBatchesTableProps) {
  const scopedHref = useScopedHref();
  useArBatchSyncSubscriber();
  const [selectedBatchUuid, setSelectedBatchUuid] = useState<string | null>(null);
  const [awaitPostingFromPendingUuid, setAwaitPostingFromPendingUuid] = useState<string | null>(
    null,
  );

  const {
    data: batchesData,
    isLoading: isBatchesLoading,
    isError: isBatchesError,
    error: batchesError,
    refetch: refetchBatches,
    isFetching: isFetchingBatches,
  } = useArBatchesQuery(
    {
      limit: batchesPageSize,
      sort: "created_at:desc",
      filters: AR_FOR_REVIEW_BATCH_FILTERS,
    },
    {
      refetchInterval: (query) => {
        const items = query.state.data?.items ?? [];
        const syncUuid = externalAwaitPostingPendingUuid ?? awaitPostingFromPendingUuid;
        const stillPendingAfterSend =
          syncUuid && items.find((b) => b.uuid === syncUuid)?.status === "pending";
        if (stillPendingAfterSend) return BATCH_LIST_STATUS_SYNC_MS;
        return false;
      },
    },
  );

  const batches = useMemo(() => batchesData?.items ?? [], [batchesData?.items]);

  useEffect(() => {
    const syncUuid = externalAwaitPostingPendingUuid ?? awaitPostingFromPendingUuid;
    if (!syncUuid) return;
    const b = batches.find((x) => x.uuid === syncUuid);
    if (!b || b.status !== "pending") {
      setAwaitPostingFromPendingUuid(null);
      if (externalAwaitPostingPendingUuid) {
        onExternalAwaitPostingPendingConsumed?.();
      }
    }
  }, [
    batches,
    awaitPostingFromPendingUuid,
    externalAwaitPostingPendingUuid,
    onExternalAwaitPostingPendingConsumed,
  ]);

  // Clear the selection when the selected batch *disappears* from the list (deleted here
  // or in another tab). A batch that was never in the list is a different case: the
  // supplement links can point at a parent older than this page of batches, and the panel
  // fetches it on its own — dropping that selection would make the link look broken.
  const seenBatchUuidsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const seen = seenBatchUuidsRef.current;
    const listed = new Set(batches.map((batch) => batch.uuid));
    listed.forEach((uuid) => seen.add(uuid));

    if (selectedBatchUuid && !listed.has(selectedBatchUuid) && seen.has(selectedBatchUuid)) {
      setSelectedBatchUuid(null);
    }
  }, [batches, selectedBatchUuid]);

  const postingStreamBatchUuids = useArBatchPostingStreamBatchUuids();
  const activePostingStreamBatchUuids = useMemo(
    () => new Set(postingStreamBatchUuids),
    [postingStreamBatchUuids],
  );

  const selectedBatch = useMemo(
    () => (selectedBatchUuid ? (batches.find((b) => b.uuid === selectedBatchUuid) ?? null) : null),
    [batches, selectedBatchUuid],
  );

  const handleOpenDetachedBatch = useCallback(
    (batchUuid: string) => {
      // The popup is its own window and reads the selection from its own URL, so
      // it is pinned to the batch's company rather than inheriting several / all.
      const companyUuid = batches.find((b) => b.uuid === batchUuid)?.company?.uuid;
      const popup = window.open(
        scopedHref(
          `/batch-loads?batch_uuid=${encodeURIComponent(batchUuid)}`,
          companyUuid ? { kind: "companies", ids: [companyUuid] } : undefined,
        ),
        `ar-batch-loads-${batchUuid}`,
        "width=1200,height=600,status=no,menubar=no,toolbar=no",
      );
      if (popup) {
        setSelectedBatchUuid((prev) => (prev === batchUuid ? null : prev));
      }
    },
    [batches, scopedHref],
  );

  const handlePanelPostStarted = useCallback((batchUuid: string) => {
    setAwaitPostingFromPendingUuid(batchUuid);
  }, []);

  const handlePanelRecalled = useCallback((batchUuid: string) => {
    setAwaitPostingFromPendingUuid((prev) => (prev === batchUuid ? null : prev));
  }, []);

  const handlePanelDeleted = useCallback(
    (batchUuid: string) => {
      setAwaitPostingFromPendingUuid((prev) => (prev === batchUuid ? null : prev));
      setSelectedBatchUuid((prev) => {
        if (prev !== batchUuid) return prev;
        const remaining = batches.filter((b) => b.uuid !== batchUuid);
        return remaining[0]?.uuid ?? null;
      });
    },
    [batches],
  );

  const isBatchLoadsOpen = Boolean(selectedBatchUuid);

  return (
    <Tabs value="batches" className="flex h-full min-h-0 w-full flex-col gap-1 overflow-hidden">
      <TabsContent
        key={isBatchLoadsOpen ? "with-batch-loads" : "without-batch-loads"}
        value="batches"
        className="mt-0 grid min-h-0 flex-1 gap-1 overflow-hidden"
        style={{
          gridTemplateRows: "auto minmax(0,1fr)",
        }}
      >
        <section className="flex min-h-0 flex-col overflow-hidden px-4">
          <div className="min-h-0 flex-1 overflow-x-auto py-4">
            {isBatchesError ? (
              <QueryErrorAlert
                error={batchesError}
                isFetching={isFetchingBatches}
                fallbackMessage="Failed to load AR batches"
                onRetry={() => {
                  void refetchBatches();
                }}
              />
            ) : isBatchesLoading ? (
              <p className="py-2 text-sm text-label-secondary">Loading batches...</p>
            ) : !batches.length ? (
              <p className="py-2 text-sm text-label-secondary">
                Nothing to review. Paid batches move to Batch history.
              </p>
            ) : (
              <div className="flex w-max items-center gap-2">
                {batches.map((batch) => (
                  <BatchSelectorCard
                    key={batch.uuid}
                    batch={batch}
                    selected={batch.uuid === selectedBatchUuid}
                    showPostingDots={isArBatchPostingStreamActive(
                      batch.uuid,
                      batch.status,
                      activePostingStreamBatchUuids,
                    )}
                    onSelect={() =>
                      setSelectedBatchUuid((prev) => (prev === batch.uuid ? null : batch.uuid))
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="flex min-h-0 flex-col overflow-hidden">
          {isBatchLoadsOpen && selectedBatchUuid ? (
            <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1 overflow-hidden">
              <ResizablePanel defaultSize="55%" minSize="25%">
                <section className="flex h-full min-h-0 flex-col overflow-hidden px-4 pb-3">
                  <ArBatchLoadsPanel
                    key={selectedBatchUuid}
                    batchUuid={selectedBatchUuid}
                    batch={selectedBatch}
                    loadsPageSize={loadsPageSize}
                    onSendToPosting={onSendToPosting}
                    onResendLines={onResendLines}
                    onPostStarted={handlePanelPostStarted}
                    onRecalled={handlePanelRecalled}
                    onDeleted={handlePanelDeleted}
                    onDetach={() => handleOpenDetachedBatch(selectedBatchUuid)}
                    onExportBatch={
                      onExportBatch ? () => onExportBatch(selectedBatchUuid) : undefined
                    }
                    isExportDisabled={isExportDisabled}
                  />
                </section>
              </ResizablePanel>

              <ResizableHandle
                withHandle
                className="bg-line aria-[orientation=horizontal]:!h-[4px] hover:bg-line data-[separator=active]:bg-line [&[aria-orientation=horizontal]>div]:rotate-0 [&>div]:outline-4 [&>div]:outline-surface hover:[&>div]:border-primary/40 data-[separator=active]:[&>div]:border-primary/45"
              />

              <ResizablePanel defaultSize="45%" minSize="25%">
                <section className="flex h-full min-h-0 flex-col overflow-hidden px-4">
                  {secondaryContent ?? (
                    <section className="min-h-0 flex-1 rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground">
                      Placeholder for the second table.
                    </section>
                  )}
                </section>
              </ResizablePanel>
            </ResizablePanelGroup>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
              {secondaryContent ?? (
                <section className="min-h-0 flex-1 rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground">
                  Placeholder for the second table.
                </section>
              )}
            </div>
          )}
        </section>
      </TabsContent>
    </Tabs>
  );
}

export default React.memo(ArBatchesTable);
