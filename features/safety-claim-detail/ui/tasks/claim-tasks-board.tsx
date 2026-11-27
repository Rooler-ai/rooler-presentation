"use client";

import { useCallback, useMemo, useState } from "react";

import type {
  ClaimDetailRead,
  ClaimTaskRead,
  ClaimTaskUpdate,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconChevronLeft, IconPlus } from "@/shared/ui/icons";

import { useDeleteClaimTask, useUpdateClaimTask } from "../../hooks/use-claim-task-mutations";
import { isClaimClosed } from "../../lib/claim-labels";
import {
  claimTaskAction,
  claimTaskColumnPatch,
  nextTaskOrder,
  stageTasks,
  withDetailTaskFields,
  type ClaimTaskColumn,
  type RecoveryTaskAction,
} from "../../lib/claim-tasks";
import { formatLongDate } from "../../lib/dates";
import {
  canMoveClaimHere,
  skippedNote,
  stagePanelMeta,
  type StageBarItem,
} from "../../lib/stage-bar";
import { TEMPLATE_KINDS, type OpenForm } from "../stage/task-card";
import { ClaimTaskDialog } from "./claim-task-dialog";
import { ClaimTaskCreateDialog } from "./claim-task-form";
import { claimTaskButtonLabel, ClaimTasksList } from "./claim-tasks-list";

/** The open task dialog: the task, and a template task's open inline form. */
export interface ClaimTaskDialogState {
  uuid: string | null;
  form: OpenForm;
}

/**
 * The Tasks tab: the viewed stage's tasks — the current one unless the stepper
 * picked another — as a list (`ClaimTasksList`, the task board's List view,
 * Figma 7209:86774; a stage holds a handful of tasks, which a three-column
 * board left mostly empty). Each row carries its own button: a stage's record
 * task opens its form ("Record payment", "Charge driver", "Note outcome"), a
 * task completed by a form opens that form, a Recovery stage task opens its
 * action in the Recovery demand card (`onOpenRecovery`); a plain task is ticked
 * off with its circle. "Add task" opens the inline form. Viewing
 * another stage, the title row offers the way back and, on a stage ahead of
 * the current one that isn't done, "Move the claim here" (no backward moves).
 */
export function ClaimTasksBoard({
  claim,
  tasks,
  isPending,
  isError,
  onRetry,
  viewed,
  current,
  lastUsableName,
  onBackToCurrent,
  onMoveHere,
  dialog,
  setDialog,
  onOpenRecovery,
}: {
  claim: ClaimDetailRead;
  tasks: ClaimTaskRead[];
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  viewed: StageBarItem;
  current: StageBarItem | null;
  /** The last stage before Closed that isn't skipped or not applicable. */
  lastUsableName: string | null;
  onBackToCurrent: () => void;
  onMoveHere: () => void;
  dialog: ClaimTaskDialogState;
  setDialog: (dialog: ClaimTaskDialogState) => void;
  /**
   * Opens an action of the Recovery demand card: "Send the demand" → send,
   * "Claim loss of use" → loss_of_use, "Record {insurer}'s answer" → answer
   * (FRONTEND-320 #16). Omitted → those tasks open like any other.
   */
  onOpenRecovery?: (action: RecoveryTaskAction) => void;
}) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const canPayroll = useCan(PERMISSIONS.AP_PAYROLL_CREATE);
  const canReadClaims = useCan(PERMISSIONS.CLAIM_READ);
  // "Charge the driver" needs ap_payroll:create and claim:read (handoff 07).
  const canCharge = canPayroll && canReadClaims;
  const closed = isClaimClosed(claim);
  const canEdit = canUpdate && !closed;
  const isCurrent = current !== null && viewed.key === current.key;
  // The tasks list carries the title in `line`; the claim detail's tasks the
  // real line (handoff 28).
  const allTasks = useMemo(() => withDetailTaskFields(tasks, claim.tasks), [tasks, claim.tasks]);
  const shown = useMemo(
    () => stageTasks(allTasks, viewed.key, { isCurrent, canCharge }),
    [allTasks, viewed.key, isCurrent, canCharge],
  );
  // Only forward onto a stage not started yet (S17.4: no backward moves).
  const canMoveHere = canUpdate && !isCurrent && canMoveClaimHere(viewed, current, closed);

  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<ClaimTaskRead | null>(null);
  const update = useUpdateClaimTask(claim.uuid);
  const remove = useDeleteClaimTask(claim.uuid);

  // Applied to the list at once; a refused change puts the row back.
  const { mutate: updateTask } = update;
  const patchTask = useCallback(
    (taskUuid: string, body: ClaimTaskUpdate, assigneeName?: string | null) =>
      updateTask(
        { taskUuid, body, assigneeName },
        { onError: (error) => showApiErrorToast(error, "Couldn't update the task") },
      ),
    [updateTask],
  );

  // A stage's record task opens straight on its form; any other opens its
  // action, or the task's dialog.
  const openTask = useCallback(
    (task: ClaimTaskRead) => {
      const action = claimTaskAction(task);
      if (action?.type === "recovery" && onOpenRecovery) onOpenRecovery(action.action);
      else if (TEMPLATE_KINDS.has(task.kind ?? "") && !task.done_at && canEdit)
        setDialog({ uuid: task.uuid, form: task.uuid });
      else setDialog({ uuid: task.uuid, form: null });
    },
    [onOpenRecovery, setDialog, canEdit],
  );

  // Done on a task that takes a record opens its form: ticking it by hand would record nothing.
  const setStatus = useCallback(
    (task: ClaimTaskRead, status: ClaimTaskColumn) => {
      if (status === "done" && claimTaskButtonLabel(task) !== null) openTask(task);
      else patchTask(task.uuid, claimTaskColumnPatch(status));
    },
    [openTask, patchTask],
  );
  const assign = useCallback(
    (task: ClaimTaskRead, uuid: string | null, name: string | null) =>
      patchTask(task.uuid, { assignee_uuid: uuid }, name),
    [patchTask],
  );
  // A stage's own tasks (payments, the outcome) stay; only added ones go.
  const canDelete = useCallback((task: ClaimTaskRead) => !TEMPLATE_KINDS.has(task.kind ?? ""), []);

  let note: string | null = null;
  if (viewed.state === "skipped" && viewed.stage) note = skippedNote(viewed.stage);
  else if (viewed.state === "not_applicable")
    note = "Marked not applicable. It stays in the history, crossed out.";

  let body: React.ReactNode;
  if (viewed.isClosed) {
    body = (
      <p className="rounded-xl bg-surface-secondary p-3.5 text-sm text-label">
        {closed
          ? `Closed ${formatLongDate(claim.closed_at)}.${claim.outcome ? ` Outcome: ${claim.outcome.label}.` : ""}`
          : `Comes after ${lastUsableName ?? "the last stage"}. Use “Mark as resolved” when the settlement is done.`}
      </p>
    );
  } else if (isPending) {
    body = (
      <div className="flex justify-center py-10">
        <Spinner className="size-6 text-label-tertiary" />
      </div>
    );
  } else if (isError) {
    body = <CompactErrorFallback message="Could not load the tasks." onRetry={onRetry} />;
  } else {
    body = (
      <>
        <ClaimTasksList
          tasks={shown}
          canEdit={canEdit}
          onOpen={openTask}
          onSetStatus={setStatus}
          onAssign={assign}
          canDelete={canDelete}
          onDelete={setToDelete}
        />
      </>
    );
  }

  const dialogTask = allTasks.find((task) => task.uuid === dialog.uuid) ?? null;

  return (
    <section className="flex flex-col gap-3 bg-surface p-4 xl:min-h-full">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg/6 font-semibold text-label">
          Tasks
          {isCurrent ? null : (
            <span className="font-medium text-label-secondary">
              {" "}
              · {viewed.name} ·{" "}
              {viewed.isClosed ? (closed ? "Done" : "Not started") : stagePanelMeta(viewed)}
            </span>
          )}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && !viewed.isClosed ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 gap-1.5 rounded-xl border-line px-3 shadow-none"
              onClick={() => setCreating(true)}
            >
              <IconPlus className="size-4" aria-hidden />
              Add task
            </Button>
          ) : null}
          {isCurrent ? null : (
            <>
              {current ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 gap-1.5 rounded-xl border-line px-3 shadow-none"
                  onClick={onBackToCurrent}
                >
                  <IconChevronLeft className="size-4" />
                  Back to {current.name}
                </Button>
              ) : null}
              {canMoveHere ? (
                <Button
                  type="button"
                  className="h-9 rounded-xl px-3 shadow-none"
                  onClick={onMoveHere}
                >
                  Move the claim here
                </Button>
              ) : null}
            </>
          )}
        </div>
      </div>
      {note ? <p className="text-sm text-label-secondary">{note}</p> : null}
      {body}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        title="Delete this task?"
        description={toDelete?.title}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!toDelete) return;
          // Off the board at once; back with a toast if the call fails.
          remove.mutate(toDelete.uuid, {
            onError: (error) => showApiErrorToast(error, "Couldn't delete the task"),
          });
          setToDelete(null);
        }}
      />
      <ClaimTaskCreateDialog
        claimUuid={claim.uuid}
        stageUuid={viewed.key}
        displayOrder={nextTaskOrder(tasks)}
        open={creating}
        onOpenChange={setCreating}
      />
      <ClaimTaskDialog
        key={dialogTask?.uuid ?? "none"}
        claim={claim}
        task={dialogTask}
        open={dialogTask !== null}
        onOpenChange={(open) => {
          if (!open) setDialog({ uuid: null, form: null });
        }}
        canEdit={canEdit}
        openForm={dialog.form}
        setOpenForm={(form) => setDialog({ ...dialog, form })}
        onOpenRecovery={onOpenRecovery}
      />
    </section>
  );
}
