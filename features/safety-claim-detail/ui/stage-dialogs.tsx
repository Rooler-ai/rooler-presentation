"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  claimsEditClaimStages,
  claimsMoveClaimStage,
  claimsPreviewClaimStageMove,
} from "@/shared/api/generated/claims/claims";
import type {
  ClaimStageRead,
  OpenRequiredTaskRead,
  StageEditItem,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { useScopeKey } from "@/shared/tenancy";
import { FormModal, FormModalFooter, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { claimDetailKeys } from "../api/query-keys";
import { useClaimMutation } from "../hooks/use-claim-mutation";
import {
  canRemoveStage,
  canToggleApplies,
  groupOpenTasks,
  newStageDraft,
  openTasksHeading,
  SKIP_REASON_MIN,
  stageDraftChip,
  stageDraftsError,
  stagesSkippedByMove,
  toStageDrafts,
  type StageDraft,
  type StageDraftChip,
} from "../lib/stage-bar";
import { reportWriteError } from "../lib/write-errors";
import { FormErrors, inputClass, linkButtonClass } from "./primitives";

/** The cargo line of the move and close dialogs (49 CFR 370.5). */
export const CARGO_ACK_LINE =
  "A written acknowledgment is due within 30 days of receiving the claim (49 CFR 370.5).";

/** An amber line or box: shown, never blocking. */
export function AmberNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-accent-orange/40 bg-accent-orange/10 px-3 py-2 text-sm text-accent-orange",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Open tasks by stage: "New: 3 tasks not done" and their titles under it. */
export function OpenTasksList({ tasks }: { tasks: readonly OpenRequiredTaskRead[] }) {
  const groups = groupOpenTasks(tasks);
  if (groups.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-0.5">
          <p className="font-medium text-label">{openTasksHeading(group)}</p>
          <ul className="list-disc pl-5 text-label-secondary">
            {group.titles.map((title, index) => (
              <li key={`${title}-${index}`}>{title}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * "Move to {stage}?" — asks the backend first (`POST …/stage/preview`): the
 * open required tasks of the stages left or skipped, the cargo
 * acknowledgment line and, on a recovery claim, a suggested skip reason. None
 * of it blocks; a move that skips stages needs a reason of 10+ characters.
 */
export function MoveStageDialog({
  claimUuid,
  stages,
  target,
  open,
  onOpenChange,
  onMoved,
}: {
  claimUuid: string;
  stages: ClaimStageRead[];
  target: ClaimStageRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMoved: () => void;
}) {
  const scopeKey = useScopeKey();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const preview = useQuery({
    queryKey: [...claimDetailKeys.detail(scopeKey, claimUuid), "stage-preview", target?.uuid ?? ""],
    queryFn: () => claimsPreviewClaimStageMove(claimUuid, { to_stage_uuid: target!.uuid }),
    enabled: open && Boolean(scopeKey && target),
    // A preview is of this moment: never reused for a later open.
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const data = preview.data;
  // Until the preview answers, the stages strictly between are the ones skipped.
  const fallbackSkipped = target ? stagesSkippedByMove(stages, target.uuid) : [];
  const skipped = data ? (data.skipping ?? []) : fallbackSkipped;
  const needsReason = data ? Boolean(data.needs_skip_reason) : fallbackSkipped.length > 0;
  const suggested = data?.suggested_skip?.reason ?? null;
  const move = useClaimMutation(
    claimUuid,
    (body: { to_stage_uuid: string; skip_reason: string | null }) =>
      claimsMoveClaimStage(claimUuid, body),
    { toDetail: (detail) => detail },
  );

  useEffect(() => {
    if (open) {
      setReason("");
      setError(null);
    }
  }, [open]);

  // Recovery claims: the backend's reason for skipping Submitted to insurer, ready to send.
  useEffect(() => {
    if (open && suggested) setReason((current) => current || suggested);
  }, [open, suggested]);

  if (!target) return null;

  const submit = () => {
    if (needsReason && reason.trim().length < SKIP_REASON_MIN) {
      setError("Say why the skipped stages aren't needed (10 characters or more).");
      return;
    }
    setError(null);
    move.mutate(
      { to_stage_uuid: target.uuid, skip_reason: needsReason ? reason.trim() : null },
      {
        onSuccess: () => {
          showSuccessToast(`Moved to ${target.name}`);
          onOpenChange(false);
          onMoved();
        },
        onError: (e) => reportWriteError(e, "Couldn't move the claim", setError),
      },
    );
  };

  const openTasks = data?.open_required_tasks ?? [];
  // The preview's warnings repeat what the task list and the cargo line say; only others show.
  const otherWarnings = (data?.warnings ?? []).filter(
    (w) => !w.startsWith("Required tasks left open") && !w.includes("370.5"),
  );
  const previewError = preview.isError
    ? getApiErrorMessage(preview.error, "Couldn't check what the move leaves behind.")
    : null;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!move.isPending) onOpenChange(next);
      }}
      title={`Move to ${target.name}?`}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          submitLabel="Move the claim"
          pendingLabel="Moving…"
          isPending={move.isPending}
          submitDisabled={preview.isPending}
        />
      }
    >
      <div className="flex flex-col gap-3 text-sm text-label">
        {preview.isPending ? (
          <div className="flex flex-col gap-2" aria-busy>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : (
          <>
            {data?.leaving ? <p>{data.leaving.name} will be marked done.</p> : null}
            <OpenTasksList tasks={openTasks} />
            {data?.cargo_ack_required ? <AmberNote>{CARGO_ACK_LINE}</AmberNote> : null}
            {otherWarnings.map((warning) => (
              <AmberNote key={warning}>{warning}</AmberNote>
            ))}
          </>
        )}
        {needsReason ? (
          <>
            <p>
              {skipped.map((s) => s.name).join(", ")} will be marked skipped. The reason stays in
              the claim’s history.
            </p>
            <label htmlFor="claim-skip-reason" className="text-[13px] text-label-secondary">
              Why aren’t they needed?
            </label>
            <Textarea
              id="claim-skip-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
              className="bg-surface-secondary"
            />
          </>
        ) : !preview.isPending && !data?.leaving ? (
          <p>The claim moves to this stage. Stages in between keep their state.</p>
        ) : null}
        <FormErrors errors={[previewError, error]} />
      </div>
    </FormModal>
  );
}

const CHIP_CLASS: Record<StageDraftChip, string> = {
  Done: "bg-accent-green/10 text-accent-green",
  Current: "bg-primary/10 text-primary",
  Skipped: "border border-dashed border-line text-label-secondary",
  "Not started": "bg-surface-tertiary text-label-secondary",
  "Not applicable": "bg-surface-tertiary text-label-tertiary line-through",
  New: "bg-accent-violet/10 text-accent-violet",
};

/**
 * "Edit stages" (✎ beside the stage bar): rename any stage, mark a template
 * stage that hasn't started "Not applicable" (or "It applies" again), remove a
 * stage added on this claim, and "Add a stage before Closed". Saves the whole
 * list in order (`PUT …/stages`); Closed always stays last.
 */
export function EditStagesDialog({
  claimUuid,
  stages,
  open,
  onOpenChange,
}: {
  claimUuid: string;
  stages: ClaimStageRead[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [drafts, setDrafts] = useState<StageDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const save = useClaimMutation(
    claimUuid,
    (items: StageEditItem[]) => claimsEditClaimStages(claimUuid, items),
    { toDetail: (detail) => detail },
  );

  useEffect(() => {
    if (open) {
      setDrafts(toStageDrafts(stages));
      setError(null);
    }
    // Seeded once per open: a refetch mid-edit must not wipe the typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const update = (key: string, patch: Partial<StageDraft>) => {
    setError(null);
    setDrafts((list) => list.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };
  const remove = (key: string) => {
    setError(null);
    setDrafts((list) => list.filter((d) => d.key !== key));
  };

  const submit = () => {
    const invalid = stageDraftsError(drafts);
    if (invalid) {
      setError(invalid);
      return;
    }
    save.mutate(
      drafts.map((d) => ({ uuid: d.uuid, name: d.name.trim(), not_applicable: d.notApplicable })),
      {
        onSuccess: () => {
          showSuccessToast("Stages saved");
          onOpenChange(false);
        },
        onError: (e) => reportWriteError(e, "Couldn't save the stages", setError),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!save.isPending) onOpenChange(next);
      }}
      title="Edit stages"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          submitLabel="Save stages"
          isPending={save.isPending}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-label-secondary">
          Closed always comes last. A stage marked not applicable stays in the history, crossed out.
        </p>
        <ol className="flex flex-col gap-2">
          {drafts.map((draft, index) => {
            const chip = stageDraftChip(draft);
            return (
              <li key={draft.key} className="flex flex-wrap items-center gap-2">
                <span className="w-5 text-right text-[13px] text-label-secondary">{index + 1}</span>
                <Input
                  aria-label={`Stage ${index + 1} name`}
                  value={draft.name}
                  maxLength={100}
                  placeholder={draft.uuid === null ? "Name the new stage" : undefined}
                  onChange={(e) => update(draft.key, { name: e.target.value })}
                  className={cn(inputClass, "min-w-0 flex-1")}
                />
                <span
                  className={cn(
                    "inline-flex h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium",
                    CHIP_CLASS[chip],
                  )}
                >
                  {chip}
                </span>
                {canToggleApplies(draft) && draft.uuid !== null ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 rounded-lg px-2 text-[13px] text-label-secondary"
                    onClick={() => update(draft.key, { notApplicable: !draft.notApplicable })}
                  >
                    {draft.notApplicable ? "It applies" : "Not applicable"}
                  </Button>
                ) : null}
                {canRemoveStage(draft) ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${draft.name || "the new stage"}`}
                    title="Remove"
                    className="text-label-secondary hover:text-accent-red"
                    onClick={() => remove(draft.key)}
                  >
                    <IconTrash01 />
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className={linkButtonClass}
          onClick={() => setDrafts((list) => [...list, newStageDraft(`new-${Date.now()}`)])}
        >
          <IconPlus className="size-4" />
          Add a stage before Closed
        </button>
        <FormErrors errors={[error]} />
      </div>
    </FormModal>
  );
}
