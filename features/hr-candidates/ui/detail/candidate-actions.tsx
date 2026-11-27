"use client";

import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";

import {
  IconCheck,
  IconDotsVertical,
  IconEdit02,
  IconLink03,
  IconLogOut01,
  IconPhone,
  IconRefreshCw,
  IconSend01,
  IconSlashCircle01,
  IconSwitchHorizontal02,
  IconUserCheck01,
} from "@/shared/ui/icons";

import type {
  AppHrSchemasCandidateCandidateRead as CandidateRead,
  CaseDetailRead,
} from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Label } from "@/shared/ui/components/label";
import { copyToClipboardWithToast } from "@/shared/ui";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import {
  HIRING_STAGE_LABEL,
  HIRING_STAGE_ORDER,
  HiringStage,
  isBackwardStageMove,
  isHiringStage,
} from "@/entities/hr-pipeline";
import { TriggerVoiceCallDialog, recipientPhones } from "@/entities/voice-assistant";
import { useCanMoveToActive } from "../../hooks/use-candidate-move-to-active";
import { canReengageCase, canRestoreCase } from "../../lib/reengage";
import { rejectionPendingOf } from "../../model/rejection-pending";
import { MoveToActiveDialog } from "../move-to-active-dialog";
import { useStageMove, type StageMoveRequest } from "../use-stage-move";
import {
  ArchiveCaseDialog,
  AssignRecruiterDialog,
  ReengageCaseDialog,
  RestoreCaseDialog,
} from "./case-lifecycle-dialogs";
import { CandidateEditDialog } from "./candidate-edit-dialog";
import { CANDIDATE_DETAIL_TAB_PARAM } from "./candidate-detail-tabs";

/**
 * The page's address to share: this candidate on the open tab. `?from=` is
 * dropped — it is the sharer's board, and the reader's back arrow should
 * land on their own.
 */
const shareableCandidateLink = () => {
  const tab = new URLSearchParams(window.location.search).get(CANDIDATE_DETAIL_TAB_PARAM);
  const query = tab ? `?${CANDIDATE_DETAIL_TAB_PARAM}=${encodeURIComponent(tab)}` : "";
  return `${window.location.origin}${window.location.pathname}${query}`;
};

export interface CandidateActionsProps {
  candidate: CandidateRead;
  /** The candidate's hiring case — its stage and archive flag decide the menu; the case commands wait for it. */
  hiringCase?: CaseDetailRead;
}

type ActionKey =
  "move" | "hire" | "archive" | "withdraw" | "restore" | "reengage" | "assign" | "call";

/**
 * The header's ⋮ menu (Figma 5377:96214; its items per the note 5343:94214:
 * Copy link · Move stage · Ai call · Edit details). The hiring case's stage
 * and archive flag decide what's offered: an open case can Move stage / Move
 * to Active / be archived (Mark withdrawn opens Archive on the They declined
 * reasons), an archived one can be Restored or Re-engaged, a hired one is
 * terminal; Copy link, Edit and Ai call stay in every stage. Move to Active, Assign recruiter, Restore, Re-engage,
 * Mark withdrawn and Archive are not in the note — they stay here until the
 * designer places them (asked 2026-10-22).
 */
export function CandidateActions({ candidate, hiringCase }: CandidateActionsProps) {
  const [open, setOpen] = useState<ActionKey | null>(null);
  const [editing, setEditing] = useState(false);
  // Radix hands focus back to a dialog's trigger; these dialogs open from a
  // menu item that is gone by then, so the ⋮ button takes it instead.
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const refocusMenu = () => setTimeout(() => menuButtonRef.current?.focus(), 0);
  const close = () => {
    setOpen(null);
    refocusMenu();
  };

  // The case is read first; the candidate row carries the same flag until it loads.
  // Archived is `archived_at`, never a stage: a closed case keeps its stage.
  const source = hiringCase ?? candidate;
  const isArchived = source.archived_at != null;
  const isHired = !isArchived && (source.stage === HiringStage.hired || source.hired_at != null);
  const isActive = !isArchived && !isHired;

  // Move to Active needs its three hire permissions; archive (reject /
  // withdraw) `candidate:update`; restore / re-engage `hiring_case:archive`; assigning the recruiter
  // `hiring_case:update`; the legacy stage move and the edit form
  // `candidate:update`. The stage itself is not a lock — an archived candidate
  // is still editable.
  const canUpdate = useCan(PERMISSIONS.CANDIDATE_UPDATE);
  const canMoveToActive = useCanMoveToActive();
  const canArchive = useCan(PERMISSIONS.HIRING_CASE_ARCHIVE);
  const stageMove = useStageMove();
  const canAssign = useCan(PERMISSIONS.HIRING_CASE_UPDATE);
  const canCall = useCan(PERMISSIONS.VOICE_CALL);

  const canMoveStage = isActive && canUpdate;
  const canHireNow = isActive && canMoveToActive;
  // The case commands need the case read (its reason, its stage, the recruiter).
  // Archive / Mark withdrawn post to `/hr/candidates/{uuid}/reject` and
  // `/withdraw`, which check `candidate:update`.
  const canArchiveNow = Boolean(hiringCase) && isActive && canUpdate;
  // Both end once Re-engage opened a new case from this one (Restore is 409 then).
  const canRestore = Boolean(hiringCase && canRestoreCase(hiringCase)) && canArchive;
  const canReengage = Boolean(hiringCase && canReengageCase(hiringCase)) && canArchive;
  const canAssignNow = Boolean(hiringCase) && !isHired && canAssign;
  // The adverse action notices are running: the final notice archives the case,
  // and the backend refuses a hand archive meanwhile (409).
  const rejectionPending = rejectionPendingOf(hiringCase?.rejection_pending) != null;
  const name = candidate.full_name || "The candidate";
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menuButtonRef}
            variant="outline"
            className="h-9 w-10 px-3"
            aria-label="More actions"
          >
            <IconDotsVertical className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => void copyToClipboardWithToast(shareableCandidateLink(), "Link")}
          >
            <IconLink03 className="mr-2 size-4" aria-hidden="true" />
            Copy link
          </DropdownMenuItem>
          {canMoveStage ? (
            <DropdownMenuItem onSelect={() => setOpen("move")}>
              <IconSwitchHorizontal02 className="mr-2 size-4" aria-hidden="true" />
              Move stage
            </DropdownMenuItem>
          ) : null}
          {canCall ? (
            <DropdownMenuItem onSelect={() => setOpen("call")}>
              <IconPhone className="mr-2 size-4" aria-hidden="true" />
              Ai call
            </DropdownMenuItem>
          ) : null}
          {canUpdate ? (
            <DropdownMenuItem onSelect={() => setEditing(true)}>
              <IconEdit02 className="mr-2 size-4" aria-hidden="true" />
              Edit details
            </DropdownMenuItem>
          ) : null}
          {canHireNow ? (
            <DropdownMenuItem onSelect={() => setOpen("hire")}>
              <IconCheck className="mr-2 size-4" aria-hidden="true" />
              Move to Active
            </DropdownMenuItem>
          ) : null}
          {canAssignNow ? (
            <DropdownMenuItem onSelect={() => setOpen("assign")}>
              <IconUserCheck01 className="mr-2 size-4" aria-hidden="true" />
              Assign recruiter
            </DropdownMenuItem>
          ) : null}
          {canRestore ? (
            <DropdownMenuItem onSelect={() => setOpen("restore")}>
              <IconRefreshCw className="mr-2 size-4" aria-hidden="true" />
              Restore candidate
            </DropdownMenuItem>
          ) : null}
          {canReengage ? (
            <DropdownMenuItem onSelect={() => setOpen("reengage")}>
              <IconSend01 className="mr-2 size-4" aria-hidden="true" />
              Re-engage
            </DropdownMenuItem>
          ) : null}
          {canArchiveNow ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={rejectionPending} onSelect={() => setOpen("withdraw")}>
                <IconLogOut01 className="mr-2 size-4" aria-hidden="true" />
                Mark withdrawn
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                disabled={rejectionPending}
                onSelect={() => setOpen("archive")}
              >
                <IconSlashCircle01 className="mr-2 size-4" aria-hidden="true" />
                Archive
              </DropdownMenuItem>
              {rejectionPending ? (
                <p className="max-w-60 px-2 py-1.5 text-xs text-label-tertiary">
                  A rejection is pending: the final adverse action notice archives the case.
                </p>
              ) : null}
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <CandidateEditDialog
        candidate={candidate}
        open={editing}
        onOpenChange={(next) => {
          setEditing(next);
          if (!next) refocusMenu();
        }}
      />

      {open === "move" ? (
        <MoveDialog
          candidate={candidate}
          currentStage={hiringCase?.stage ?? candidate.stage}
          onClose={close}
          requestMove={stageMove.requestMove}
          isPending={stageMove.isPending}
        />
      ) : null}
      {stageMove.dialogs}
      {open === "hire" ? (
        <MoveToActiveDialog
          candidate={candidate}
          onClose={close}
          noSteps={hiringCase?.steps.length === 0}
        />
      ) : null}
      {hiringCase && (open === "archive" || open === "withdraw") ? (
        <ArchiveCaseDialog
          caseUuid={hiringCase.uuid}
          name={name}
          open
          onOpenChange={(next) => !next && close()}
          mode={open === "withdraw" ? "withdraw" : "archive"}
        />
      ) : null}
      {hiringCase && open === "restore" ? (
        <RestoreCaseDialog
          caseUuid={hiringCase.uuid}
          name={name}
          open
          onOpenChange={(next) => !next && close()}
          stage={hiringCase.stage}
        />
      ) : null}
      {hiringCase && open === "reengage" ? (
        <ReengageCaseDialog
          caseUuid={hiringCase.uuid}
          name={name}
          open
          onOpenChange={(next) => !next && close()}
          needsClearinghouseQuery={Boolean(hiringCase.needs_clearinghouse_query)}
        />
      ) : null}
      {hiringCase && open === "assign" ? (
        <AssignRecruiterDialog
          caseUuid={hiringCase.uuid}
          name={name}
          open
          onOpenChange={(next) => !next && close()}
          current={hiringCase.recruiter}
        />
      ) : null}
      <TriggerVoiceCallDialog
        open={open === "call"}
        onOpenChange={(next) => {
          setOpen(next ? "call" : null);
          if (!next) refocusMenu();
        }}
        owner={{ owner_type: "candidate", owner_uuid: candidate.uuid }}
        presetToNumbers={recipientPhones(candidate.phone)}
      />
    </>
  );
}

/* ------------------------------------------------------------------ Move */

/**
 * "Move stage": one of the fixed stages, through `useStageMove`. Hired isn't
 * offered (that is Move to Active). An earlier stage closes this dialog and
 * asks why it moves back; a forward move the backend refuses names the steps
 * still open, and the dialog stays.
 */
function MoveDialog({
  candidate,
  currentStage,
  onClose,
  requestMove,
  isPending,
}: {
  candidate: CandidateRead;
  currentStage: string;
  onClose: () => void;
  requestMove: (request: StageMoveRequest) => void;
  isPending: boolean;
}) {
  const [stage, setStage] = useState<string>(currentStage);

  const submit = () => {
    if (!isHiringStage(stage) || stage === currentStage) return;
    const request: StageMoveRequest = {
      uuid: candidate.uuid,
      name: candidate.full_name || "The candidate",
      from: currentStage,
      to: stage,
      onMoved: onClose,
    };
    // A move back continues in the reason dialog.
    if (isBackwardStageMove(currentStage, stage)) onClose();
    requestMove(request);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move candidate</DialogTitle>
          <DialogDescription>Pick the stage to move {candidate.full_name} into.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="move-candidate-stage">Stage</Label>
          <Select value={stage} onValueChange={setStage}>
            <SelectTrigger id="move-candidate-stage">
              <SelectValue placeholder="Select a stage" />
            </SelectTrigger>
            <SelectContent>
              {HIRING_STAGE_ORDER.map((s) => (
                <SelectItem key={s} value={s} disabled={s === HiringStage.hired}>
                  {s === HiringStage.hired
                    ? `${HIRING_STAGE_LABEL[s]} (use Move to Active)`
                    : HIRING_STAGE_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={isPending || stage === currentStage}>
            {isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            Move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
