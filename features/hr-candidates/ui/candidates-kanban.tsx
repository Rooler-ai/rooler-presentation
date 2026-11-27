"use client";

import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { KanbanView, showErrorToast, type KanbanColumnDef } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";
import { HiringStage, isHiringStage } from "@/entities/hr-pipeline";

import {
  useCandidatesBoardQuery,
  type CandidatesBoardParams,
} from "../hooks/use-candidates-board-query";
import { hrCandidatesKeys } from "../api/query-keys";
import { kanbanColumnSubtitle } from "../lib/kanban-column-meta";
import type { CandidateRow } from "../model/candidate-row";
import { CandidateCard } from "./candidate-card";
import { useCandidateRowActions } from "./candidate-row-menu";
import { EligibleAgainGroup } from "./eligible-again-group";
import { useArchivedCaseActions } from "./use-archived-case-actions";
import { useStageMove } from "./use-stage-move";

export interface CandidatesKanbanProps extends CandidatesBoardParams {
  onOpen: (id: string) => void;
}

const COLUMN_WIDTH = "310px";

function NobodyHere() {
  return (
    <div className="flex h-[60px] items-center justify-center rounded-2xl border border-line bg-surface text-xs font-medium text-label-tertiary">
      Nobody here
    </div>
  );
}

/**
 * Candidates kanban (Figma 6958:117292), drawn from `GET /hr/candidates/board`
 * alone (BAC-524, BAC-539): the six fixed hiring stages in board order under
 * the toolbar's search and filters. Each column's header carries the server's
 * label and total, and how many are past their time limit ("1 over").
 *
 * Drag-and-drop goes through `useStageMove` (`POST /hr/candidates/{uuid}/move`):
 * a forward move the backend refuses (open steps) shows its message, a drop on
 * an earlier stage asks why first, and a drop onto Hired is intercepted (hiring
 * goes through Move to Active). Every refusal or cancel invalidates the
 * candidates root so the kanban re-seeds the dragged card back to its column.
 * There is no manual order (the backend sorts longest in stage first), so a
 * drop inside a column snaps back (`reorderable={false}`). A card's ⋯ menu
 * (with `candidate:update`, what `/reject` and `/withdraw` check) opens the candidate page's archive dialog on
 * Reject or Withdraw.
 *
 * Above the Lead cards sits "Eligible again" (`eligible_again` of the Lead
 * column, `KanbanView`'s `renderColumnTop`): archived people whose
 * eligible-again date came, with Re-engage, Snooze and Don't resurface. They
 * are not kanban items — never dragged, never a drop target.
 */
export function CandidatesKanban({ search, filters, onOpen }: CandidatesKanbanProps) {
  const board = useCandidatesBoardQuery({ search, filters });
  const { requestMove, dialogs } = useStageMove();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const canUpdate = useCan(PERMISSIONS.CANDIDATE_UPDATE);
  // A card's ⋯ → AI call / Withdraw / Reject: the candidate page's dialogs.
  const rowActions = useCandidateRowActions();

  const { actions: archivedActions, dialogs: archivedDialogs } = useArchivedCaseActions();
  const eligibleAgain = useMemo(
    () => board.columns.find((column) => column.stage === HiringStage.lead)?.eligibleAgain ?? [],
    [board.columns],
  );
  const renderColumnTop = (columnId: string) =>
    columnId === HiringStage.lead ? (
      <EligibleAgainGroup rows={eligibleAgain} onOpen={onOpen} actions={archivedActions} />
    ) : null;
  // Lead's "Nobody here" would read wrong under a full Eligible again group.
  const renderColumnEmpty = (columnId: string) =>
    columnId === HiringStage.lead && eligibleAgain.length > 0 ? null : <NobodyHere />;

  const rows = useMemo(() => board.columns.flatMap((column) => column.rows), [board.columns]);
  const rowById = useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows]);
  // The column a card came in, so a card sits exactly where the board put it.
  const columnByRow = useMemo(
    () =>
      new Map(board.columns.flatMap((column) => column.rows.map((row) => [row.id, column.stage]))),
    [board.columns],
  );

  /**
   * Stable handle so `KanbanView` doesn't re-key its inner accessors on every
   * render — pairs with the memoized `CandidateCard` to keep drag commits cheap.
   */
  const getColumn = useCallback(
    (row: CandidateRow) => columnByRow.get(row.id) ?? row.stage,
    [columnByRow],
  );

  const columns = useMemo<KanbanColumnDef[]>(
    () =>
      board.columns.map((column) => {
        const over = kanbanColumnSubtitle(column.overLimitCount);
        return {
          id: column.stage,
          label: column.label,
          count: column.count,
          // Hired shows the hires of each company's "hired on board" window,
          // which differs per company — so no number, just what it is.
          description: over ? (
            <span className="text-accent-red">{over}</span>
          ) : column.stage === HiringStage.hired ? (
            "Hired recently"
          ) : undefined,
        };
      }),
    [board.columns],
  );

  const handleMove = useCallback(
    (id: string, toStage: string) => {
      const snapBack = () =>
        void queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.all(scopeKey) });
      // `KanbanView` has no drag lock, so a drop without `candidate:update`
      // is refused here and the card snaps back on the re-seed.
      if (!canUpdate) {
        showErrorToast("You don't have permission to move candidates.");
        snapBack();
        return;
      }
      if (!isHiringStage(toStage)) {
        snapBack();
        return;
      }
      requestMove({
        uuid: id,
        name: rowById.get(id)?.fullName || "The candidate",
        from: columnByRow.get(id),
        to: toStage,
        onReverted: snapBack,
      });
    },
    [canUpdate, requestMove, columnByRow, rowById, queryClient, scopeKey],
  );

  const renderCard = useCallback(
    (r: CandidateRow) => (
      <CandidateCard
        row={r}
        onOpen={onOpen}
        onArchive={rowActions.onArchive}
        onAiCall={rowActions.onAiCall}
      />
    ),
    [onOpen, rowActions.onArchive, rowActions.onAiCall],
  );

  const getId = useCallback((r: CandidateRow): string => r.id, []);

  if (board.isLoading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-sm text-label-secondary">
        <Spinner className="size-5" />
        Loading pipeline…
      </div>
    );
  }

  if (board.isError && !board.data) {
    // The interceptor reports the failure; the board says it couldn't load.
    return (
      <div className="flex h-64 items-center justify-center text-sm text-label-secondary">
        The board couldn’t be loaded.
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col pb-1">
      <KanbanView<CandidateRow>
        variant="refresh"
        cardChrome="none"
        countPlacement="end"
        className="gap-2"
        minColumnWidth={COLUMN_WIDTH}
        columns={columns}
        items={rows}
        getId={getId}
        getColumn={getColumn}
        onItemMove={handleMove}
        reorderable={false}
        disabled={!canUpdate}
        renderCard={renderCard}
        renderColumnEmpty={renderColumnEmpty}
        renderColumnTop={renderColumnTop}
      />
      {dialogs}
      {archivedDialogs}
      {rowActions.dialogs}
    </div>
  );
}
