"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { useDebouncedValue, useEntityDetailUrlOpeners, useSyncedScrollPair } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  PillTabs,
  SearchField,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { DetailPageHeader } from "@/shared/ui/detail-page-header";
import { IconCheck, IconTrash01 } from "@/shared/ui/icons";
import type {
  ArReconciliationDetailRead,
  ArReconciliationLineRead,
  ArRemittanceRowRead,
} from "@/shared/api/generated/models";

import {
  useInfiniteArReconciliationLinesQuery,
  useInfiniteArRemittanceRowsQuery,
} from "../hooks/use-ar-reconciliation-query";
import {
  useArReconciliationReviewMutation,
  usePostArReconciliationMutation,
  type ArReconciliationReviewAction,
} from "../hooks/use-ar-reconciliation-mutations";
import {
  getArReconciliationErrorDetail,
  type ArReconciliationErrorDetail,
} from "../lib/reconciliation-errors";
import {
  getArReconciliationFileColumns,
  getArReconciliationSystemColumns,
  getArReconciliationUnmatchedColumns,
  type ArReconciliationUnmatchedRow,
} from "./ar-reconciliation-review-columns";

type ReviewTab = "matching" | "unmatched";

const REVIEW_TABS = [
  { value: "matching", label: "Matching Invoices" },
  { value: "unmatched", label: "Unmatched Invoices" },
] as const;

/** Invoices the report paid something against — to the cent, short or over. */
const MATCHING_FILTER = JSON.stringify({
  match_status: { $in: ["matched", "short_paid", "over_paid"] },
});

/** Invoices in the run the report never mentions. */
const UNMATCHED_FILTER = JSON.stringify({ match_status: { $eq: "missing_from_file" } });

/** Report payment lines that matched none of the run's invoices. */
const PAYMENT_ONLY_FILTER = JSON.stringify({ payment_only: { $eq: true } });

const LINES_SORT = "ar_invoice.invoice_number:asc";

/** The grids sit under this page's own toolbar — theirs is not drawn. */
const noToolbar = () => null;

/**
 * Short or over and not yet reviewed — the rows a reviewer has to look at, tinted on both
 * sides (Figma: red at 10%). Marking one as reconciled clears it. The hover shade rides
 * along: the row base's grey hover would otherwise wipe it.
 */
const offRowClassName = (line: ArReconciliationLineRead) =>
  (line.match_status === "short_paid" || line.match_status === "over_paid") && !line.reconciled_at
    ? "bg-accent-red/10 hover:bg-accent-red/15"
    : undefined;

/** The checked rows of the open tab, split the way the review endpoints take them. */
interface ReviewPick {
  lineUuids: string[];
  rowUuids: string[];
  /** Every checked row is already marked — the button offers the undo instead. */
  allReconciled: boolean;
}

const EMPTY_PICK: ReviewPick = { lineUuids: [], rowUuids: [], allReconciled: false };

/** Stable, so a run without payment-only rows doesn't rebuild the table every render. */
const NO_REPORT_ROWS: ArRemittanceRowRead[] = [];

const samePick = (a: ReviewPick, b: ReviewPick) =>
  a.allReconciled === b.allReconciled &&
  a.lineUuids.join() === b.lineUuids.join() &&
  a.rowUuids.join() === b.rowUuids.join();

const pickSize = (pick: ReviewPick) => pick.lineUuids.length + pick.rowUuids.length;

/** One confirm dialog serves the three review actions. */
const ACTION_COPY: Record<
  ArReconciliationReviewAction,
  {
    title: (rows: string) => string;
    description: string;
    confirmLabel: string;
    pendingLabel: string;
    done: (rows: string) => string;
    failed: string;
  }
> = {
  mark: {
    title: (rows) => `Mark ${rows} as reconciled?`,
    description:
      "A short-paid invoice among them posts as Short paid — the shortfall is accepted — instead of staying open. Nothing else changes.",
    confirmLabel: "Mark as reconciled",
    pendingLabel: "Marking…",
    done: (rows) => `Marked ${rows} as reconciled.`,
    failed: "Could not mark the rows as reconciled",
  },
  unmark: {
    title: (rows) => `Unmark ${rows}?`,
    description: "They go back to unreviewed; a short-paid invoice posts as still open again.",
    confirmLabel: "Unmark",
    pendingLabel: "Unmarking…",
    done: (rows) => `Unmarked ${rows}.`,
    failed: "Could not unmark the rows",
  },
  remove: {
    title: (rows) => `Delete ${rows}?`,
    description:
      "They are taken out of this reconciliation and its totals update. A report line stays out even if the same file is uploaded again. This can't be undone.",
    confirmLabel: "Delete",
    pendingLabel: "Deleting…",
    done: (rows) => `Deleted ${rows} from the reconciliation.`,
    failed: "Could not delete the rows",
  },
};

export interface ArReconciliationReviewPageProps {
  /** A draft whose report has been read. */
  run: ArReconciliationDetailRead;
  onBack: () => void;
}

/**
 * Reviewing a draft run before it is posted (Figma 4602:72006): the invoices the report
 * paid, each beside what the report says about it, and what didn't match on either side.
 * Checked rows can be marked as reconciled (or unmarked) and, on Unmatched, deleted from
 * the run. "Finalize" posts the run (`POST /reconciliations/{uuid}/post`) — payments
 * recorded, invoice statuses moved, run locked — after which the page becomes the run's
 * summary.
 */
export function ArReconciliationReviewPage({ run, onBack }: ArReconciliationReviewPageProps) {
  useBreadcrumbLabel(run.uuid, `Reconciliation #${run.number}`);
  // Posting needs both, as the backend checks.
  const canCreate = useCan(PERMISSIONS.AR_BATCH_CREATE);
  const canUpdate = useCan(PERMISSIONS.AR_BATCH_UPDATE);
  const canPost = canCreate && canUpdate;

  const [tab, setTab] = useState<ReviewTab>("matching");
  // The rows checked in the open tab's table — its toolbar buttons wait for one.
  const [pick, setPick] = useState<ReviewPick>(EMPTY_PICK);
  // Bumped after an action: remounting the tab's grid is what clears its checkboxes.
  const [gridEpoch, setGridEpoch] = useState(0);
  const switchTab = (next: ReviewTab) => {
    setPick(EMPTY_PICK);
    setTab(next);
  };

  // Server-side search across invoice, load, customer and note — debounced, both tabs.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim()) || undefined;

  const [finalizeOpen, setFinalizeOpen] = useState(false);
  // The action stays set after its dialog closes, so the closing dialog keeps its copy.
  const [action, setAction] = useState<ArReconciliationReviewAction>("mark");
  const [actionOpen, setActionOpen] = useState(false);
  const openAction = (next: ArReconciliationReviewAction) => {
    setAction(next);
    setActionOpen(true);
  };
  const selectedCount = pickSize(pick);
  const selectedLabel = `${selectedCount} selected ${selectedCount === 1 ? "row" : "rows"}`;
  // A blocked post names every invoice that can no longer take its payment — too long
  // for a toast.
  const [issue, setIssue] = useState<ArReconciliationErrorDetail | null>(null);
  const postMutation = usePostArReconciliationMutation(run.uuid);
  const reviewMutation = useArReconciliationReviewMutation(run.uuid);

  const onFinalize = async () => {
    setIssue(null);
    try {
      await postMutation.mutateAsync();
      showSuccessToast(`Reconciliation #${run.number} posted.`);
    } catch (error) {
      setIssue(getArReconciliationErrorDetail(error));
      showApiErrorToast(error, "Could not post the reconciliation");
    } finally {
      setFinalizeOpen(false);
    }
  };

  const onReviewAction = async () => {
    const copy = ACTION_COPY[action];
    try {
      await reviewMutation.mutateAsync({
        action,
        selection: { line_uuids: pick.lineUuids, remittance_row_uuids: pick.rowUuids },
      });
      showSuccessToast(copy.done(selectedLabel));
      setPick(EMPTY_PICK);
      setGridEpoch((epoch) => epoch + 1);
    } catch (error) {
      // 409 on a run posted meanwhile, 404 on a row that left it — the backend's words.
      showApiErrorToast(error, copy.failed);
    } finally {
      setActionOpen(false);
    }
  };

  const actionCopy = ACTION_COPY[action];
  const hasSelection = selectedCount > 0;
  const markAction: ArReconciliationReviewAction = pick.allReconciled ? "unmark" : "mark";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPageHeader title={`Reconciliation #${run.number}`} onBack={onBack} />

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-3">
        <PillTabs
          items={REVIEW_TABS}
          value={tab}
          onChange={switchTab}
          ariaLabel="Reconciliation invoices"
          layoutId="ar-reconciliation-review-tabs"
        />
        <div className="flex items-center gap-2">
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search invoices in this reconciliation"
            className="w-[220px]"
          />
          {canUpdate ? (
            // Checked rows that are all marked already get the undo in the same place.
            <Button
              className="h-9 rounded-[10px] px-4 shadow-none"
              disabled={!hasSelection || reviewMutation.isPending}
              onClick={() => openAction(markAction)}
            >
              {markAction === "unmark" ? "Unmark reconciled" : "Mark as reconciled"}
            </Button>
          ) : null}
          {tab === "matching" && canPost ? (
            // Posts the whole run, so it doesn't wait for a selection.
            <Button
              variant="outline"
              className="h-9 gap-1.5 rounded-[10px] border-line px-4 text-primary shadow-none hover:text-primary"
              disabled={postMutation.isPending}
              onClick={() => setFinalizeOpen(true)}
            >
              <IconCheck className="size-4" aria-hidden="true" />
              Finalize
            </Button>
          ) : null}
          {tab === "unmatched" && canUpdate ? (
            <Button
              variant="outline"
              className="h-9 gap-1.5 rounded-[10px] border-line px-4 text-accent-red shadow-none hover:text-accent-red"
              disabled={!hasSelection || reviewMutation.isPending}
              onClick={() => openAction("remove")}
            >
              <IconTrash01 className="size-4" aria-hidden="true" />
              Delete
            </Button>
          ) : null}
        </div>
      </div>

      {issue ? (
        <div className="shrink-0 px-4 pb-3">
          <Alert variant="destructive">
            <AlertTitle>{issue.message}</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {issue.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        {tab === "matching" ? (
          <MatchingInvoices
            key={gridEpoch}
            runUuid={run.uuid}
            search={search}
            onPickChange={setPick}
          />
        ) : (
          <UnmatchedInvoices
            key={gridEpoch}
            runUuid={run.uuid}
            search={search}
            hasPaymentOnly={(run.payment_only_count ?? 0) > 0}
            onPickChange={setPick}
          />
        )}
      </div>

      <ConfirmDialog
        open={actionOpen}
        onOpenChange={(open) => {
          if (!open && !reviewMutation.isPending) setActionOpen(false);
        }}
        variant={action === "remove" ? "destructive" : "default"}
        title={actionCopy.title(selectedLabel)}
        description={actionCopy.description}
        confirmLabel={actionCopy.confirmLabel}
        pendingLabel={actionCopy.pendingLabel}
        isPending={reviewMutation.isPending}
        onConfirm={() => void onReviewAction()}
      />
      <ConfirmDialog
        open={finalizeOpen}
        onOpenChange={setFinalizeOpen}
        variant="default"
        title={`Finalize reconciliation #${run.number}?`}
        description="A payment is recorded for every credited invoice and their statuses move. This can't be undone — the run is locked afterwards."
        confirmLabel="Finalize"
        pendingLabel="Finalizing…"
        isPending={postMutation.isPending}
        onConfirm={() => void onFinalize()}
      />
    </div>
  );
}

/**
 * Reports the grid's checked ids up as a `ReviewPick`. `resolve` maps an id to what it
 * is; an id whose row isn't loaded (a search hid it) still goes to the server, it just
 * can't vouch for "already reconciled".
 */
function usePickReporter(
  resolve: (id: string) => { kind: "line" | "row"; uuid: string; reconciled: boolean | null },
  onPickChange: (pick: ReviewPick) => void,
) {
  const [ids, setIds] = useState<string[]>([]);
  const lastPick = useRef<ReviewPick | null>(null);
  useEffect(() => {
    const lineUuids: string[] = [];
    const rowUuids: string[] = [];
    let allReconciled = ids.length > 0;
    for (const id of ids) {
      const item = resolve(id);
      (item.kind === "line" ? lineUuids : rowUuids).push(item.uuid);
      if (item.reconciled !== true) allReconciled = false;
    }
    const pick = { lineUuids, rowUuids, allReconciled };
    // A refetch rebuilds `resolve` without changing the pick — don't re-render the page.
    if (lastPick.current && samePick(lastPick.current, pick)) return;
    lastPick.current = pick;
    onPickChange(pick);
  }, [ids, resolve, onPickChange]);
  return setIds;
}

/**
 * Two tables side by side over the same rows: ours on the left, the report's on the
 * right. Each scrolls in its frame (headers stay put) and they scroll as one on both
 * axes, so a row and its twin stay level; only the left one pages in more — the right
 * follows it down, which is what triggers the next page.
 */
function MatchingInvoices({
  runUuid,
  search,
  onPickChange,
}: {
  runUuid: string;
  search: string | undefined;
  onPickChange: (pick: ReviewPick) => void;
}) {
  const lines = useInfiniteArReconciliationLinesQuery(runUuid, {
    filters: MATCHING_FILTER,
    search,
    sort: LINES_SORT,
  });
  const { invoicePageHref } = useEntityDetailUrlOpeners();
  const systemColumns = useMemo(
    () => getArReconciliationSystemColumns({ invoiceHref: invoicePageHref }),
    [invoicePageHref],
  );
  const fileColumns = useMemo(() => getArReconciliationFileColumns(), []);
  const [systemScrollRef, fileScrollRef] = useSyncedScrollPair();

  // Matching ids are the line uuids themselves.
  const resolve = useMemo(() => {
    const byUuid = new Map(lines.rows.map((line) => [line.uuid, line]));
    return (id: string) => {
      const line = byUuid.get(id);
      return {
        kind: "line" as const,
        uuid: id,
        reconciled: line ? Boolean(line.reconciled_at) : null,
      };
    };
  }, [lines.rows]);
  const onSelectionChange = usePickReporter(resolve, onPickChange);

  const shared = {
    data: lines.rows,
    getRowId: (row: ArReconciliationLineRead) => row.uuid,
    isLoading: lines.isLoading,
    emptyState: "No invoice in the report matched this run.",
    getRowClassName: offRowClassName,
    renderToolbar: noToolbar,
    virtualized: false,
    compactLayout: true,
    autoHeight: true,
  };

  return (
    <div className="flex min-h-0 gap-1 rounded-[14px] border border-line bg-surface-card p-1">
      <ReviewSide title="Invoices in System">
        <DataGridTable
          {...shared}
          tableId="ar-reconciliation-review-system"
          columns={systemColumns}
          fetchNextPage={() => void lines.fetchNextPage()}
          hasNextPage={Boolean(lines.hasNextPage)}
          isFetchingNextPage={lines.isFetchingNextPage}
          // The checkbox column adds width only, so rows stay level with the file side.
          enableSelection
          disableBulkActionsBar
          onSelectionChange={onSelectionChange}
          scrollContainerRef={systemScrollRef}
        />
      </ReviewSide>
      <ReviewSide title="Invoices in File">
        <DataGridTable
          {...shared}
          tableId="ar-reconciliation-review-file"
          columns={fileColumns}
          scrollContainerRef={fileScrollRef}
        />
      </ReviewSide>
    </div>
  );
}

function ReviewSide({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-1">
      <h2 className="px-2 py-1 text-base/5 font-semibold text-label">{title}</h2>
      {children}
    </section>
  );
}

/**
 * What didn't match, from both sides, in one table (Figma 4624:79547): the report's
 * payment lines that matched none of the run's invoices — typically an invoice paid in the
 * file but left out of this run — then the run's invoices the report never mentions.
 * Both page in from the server; the report lines come first, so they page in first.
 */
function UnmatchedInvoices({
  runUuid,
  search,
  hasPaymentOnly,
  onPickChange,
}: {
  runUuid: string;
  search: string | undefined;
  /** The run's header counts payment-only lines — skip the report read when it says none. */
  hasPaymentOnly: boolean;
  onPickChange: (pick: ReviewPick) => void;
}) {
  const lines = useInfiniteArReconciliationLinesQuery(runUuid, {
    filters: UNMATCHED_FILTER,
    search,
    sort: LINES_SORT,
  });
  const paymentOnly = useInfiniteArRemittanceRowsQuery(runUuid, {
    filters: PAYMENT_ONLY_FILTER,
    search,
    sort: "row_number:asc",
    enabled: hasPaymentOnly,
  });
  // A disabled query keeps its last pages: once the header says none are left, show none.
  const reportRows = hasPaymentOnly ? paymentOnly.rows : NO_REPORT_ROWS;
  const { invoicePageHref } = useEntityDetailUrlOpeners();
  const columns = useMemo(
    () => getArReconciliationUnmatchedColumns({ invoiceHref: invoicePageHref }),
    [invoicePageHref],
  );

  const rows = useMemo<ArReconciliationUnmatchedRow[]>(
    () => [
      ...reportRows.map((row) => ({ kind: "report" as const, id: `report-${row.uuid}`, row })),
      ...lines.rows.map((line) => ({ kind: "invoice" as const, id: `invoice-${line.uuid}`, line })),
    ],
    [reportRows, lines.rows],
  );

  // Ids are `report-<row uuid>` / `invoice-<line uuid>` — the prefix says which list.
  const resolve = useMemo(() => {
    const byId = new Map(rows.map((row) => [row.id, row]));
    return (id: string) => {
      const item = byId.get(id);
      const isReport = id.startsWith("report-");
      const uuid = id.slice(isReport ? "report-".length : "invoice-".length);
      const source = item ? (item.kind === "report" ? item.row : item.line) : null;
      return {
        kind: isReport ? ("row" as const) : ("line" as const),
        uuid,
        reconciled: source ? Boolean(source.reconciled_at) : null,
      };
    };
  }, [rows]);
  const onSelectionChange = usePickReporter(resolve, onPickChange);

  const reportHasMore = hasPaymentOnly && Boolean(paymentOnly.hasNextPage);

  return (
    <DataGridTable
      tableId="ar-reconciliation-review-unmatched"
      columns={columns}
      data={rows}
      getRowId={(row) => row.id}
      enableSelection
      // Figma 4624:79547 picks unmatched rows one by one — no header checkbox.
      hideSelectAll
      disableBulkActionsBar
      onSelectionChange={onSelectionChange}
      isLoading={lines.isLoading || (hasPaymentOnly && paymentOnly.isLoading)}
      fetchNextPage={() => void (reportHasMore ? paymentOnly : lines).fetchNextPage()}
      hasNextPage={reportHasMore || Boolean(lines.hasNextPage)}
      isFetchingNextPage={lines.isFetchingNextPage || paymentOnly.isFetchingNextPage}
      emptyState="Nothing unmatched — the report and the run agree."
      renderToolbar={noToolbar}
      compactLayout
      autoHeight
    />
  );
}
