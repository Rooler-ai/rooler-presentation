"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconDotsHorizontal, IconLogOut01, IconPhone, IconSlashCircle01 } from "@/shared/ui/icons";

import type { CandidateRow } from "../model/candidate-row";
import { ArchiveCaseDialog } from "./detail/case-lifecycle-dialogs";
import { CandidateAiCallDialog } from "./detail/candidate-ai-call-button";

/** A row's ⋯ → Reject (We declined / Closed) or Withdraw (They declined). */
export type CandidateArchiveMode = "reject" | "withdraw";

export interface CandidateRowMenuActions {
  /** Opens the archive dialog; omitted without `candidate:update`. */
  onArchive?: (row: CandidateRow, mode: CandidateArchiveMode) => void;
  /** Opens the AI call dialog; omitted without `hiring_case:update`. */
  onAiCall?: (row: CandidateRow) => void;
}

/**
 * A candidate's ⋯ menu — the same on a board card and a table row: Withdraw,
 * Reject and AI call, on an open case. Nothing to offer (closed, or no
 * permission) → no button. AI call
 * waits while the case's call is in progress.
 */
export function CandidateRowMenu({
  row,
  onArchive,
  onAiCall,
  triggerClassName,
}: CandidateRowMenuActions & { row: CandidateRow; triggerClassName?: string }) {
  // Archived or hired: nothing left to withdraw, reject or call about.
  if (row.archivedAt != null || row.stage === "hired") return null;
  if (!onArchive && !onAiCall) return null;
  const calling = row.aiCallStatus === "calling";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={triggerClassName ?? "size-6 rounded-lg text-label-secondary"}
          aria-label={`More actions for ${row.fullName}`}
        >
          <IconDotsHorizontal className="size-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {onAiCall ? (
          <DropdownMenuItem disabled={calling} onSelect={() => onAiCall(row)}>
            <IconPhone className="mr-2 size-4" aria-hidden />
            {calling ? "AI call in progress" : "AI call"}
          </DropdownMenuItem>
        ) : null}
        {onAiCall && onArchive ? <DropdownMenuSeparator /> : null}
        {onArchive ? (
          <>
            <DropdownMenuItem onSelect={() => onArchive(row, "withdraw")}>
              <IconLogOut01 className="mr-2 size-4" aria-hidden />
              Withdraw
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => onArchive(row, "reject")}
            >
              <IconSlashCircle01 className="mr-2 size-4" aria-hidden />
              Reject
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The ⋯ menu's handlers for a list of open cases (board or table) and the
 * dialogs they open — the candidate page's archive dialog and its AI call
 * dialog. Render `dialogs` once beside the list.
 */
export function useCandidateRowActions(): CandidateRowMenuActions & { dialogs: ReactNode } {
  const canArchive = useCan(PERMISSIONS.CANDIDATE_UPDATE);
  const canCall = useCan(PERMISSIONS.HIRING_CASE_UPDATE);
  const [archiving, setArchiving] = useState<{
    row: CandidateRow;
    mode: CandidateArchiveMode;
  } | null>(null);
  const [calling, setCalling] = useState<CandidateRow | null>(null);

  const onArchive = useCallback(
    (row: CandidateRow, mode: CandidateArchiveMode) => setArchiving({ row, mode }),
    [],
  );
  const onAiCall = useCallback((row: CandidateRow) => setCalling(row), []);

  const dialogs = (
    <>
      {archiving ? (
        <ArchiveCaseDialog
          caseUuid={archiving.row.id}
          name={archiving.row.fullName || "The candidate"}
          open
          onOpenChange={(next) => !next && setArchiving(null)}
          mode={archiving.mode}
        />
      ) : null}
      {calling ? (
        <CandidateAiCallDialog
          caseUuid={calling.id}
          open
          onOpenChange={(next) => !next && setCalling(null)}
        />
      ) : null}
    </>
  );

  return useMemo(
    () => ({
      onArchive: canArchive ? onArchive : undefined,
      onAiCall: canCall ? onAiCall : undefined,
      dialogs,
    }),
    // `dialogs` follows the two pieces of state it reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canArchive, canCall, onArchive, onAiCall, archiving, calling],
  );
}
