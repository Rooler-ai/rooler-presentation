"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import type { BackgroundTask } from "@/entities/task/model/task-store";
import { getApiErrorMessage } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { jobSelection, useScopeKeyOptional } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { FormModal } from "@/shared/ui/form-modal";
import { IconAlertTriangle, IconCheckCircle, IconInfoCircle } from "@/shared/ui/icons";
import { TruncatedText } from "@/shared/ui/truncated-text";

import { accountingSyncApi } from "../api/accounting-sync";
import { accountingSyncKeys } from "../api/query-keys";
import {
  isSyncJobFinished,
  runOfSyncJob,
  summarizeAccountingSyncRun,
  type AccountingSyncRunLine,
} from "../model/sync-run";
import {
  accountingSyncLabelsOf,
  isAccountingSyncTaskActive,
  readAccountingSyncTaskMeta,
  type AccountingSyncTaskMeta,
} from "../model/sync-task";

/** The small buttons of a task card (the size of its "Download"). */
const CARD_BUTTON_CLASS = "h-7 gap-1 rounded-lg px-2 text-[10px] font-semibold";

const LINE_ICON: Record<
  AccountingSyncRunLine["tone"],
  { icon: typeof IconCheckCircle; className: string }
> = {
  success: { icon: IconCheckCircle, className: "text-accent-green" },
  info: { icon: IconInfoCircle, className: "text-label-tertiary" },
  warning: { icon: IconAlertTriangle, className: "text-accent-orange" },
  error: { icon: IconAlertTriangle, className: "text-accent-red" },
};

interface ResultDialogProps {
  task: BackgroundTask;
  meta: AccountingSyncTaskMeta;
  open: boolean;
  onClose: () => void;
}

/**
 * What became of every document of a finished sync: a line per outcome, and
 * the documents that were not synced, each with the backend's reason. Read
 * from the job itself, so it is the same on any page.
 */
function AccountingSyncResultDialog({ task, meta, open, onClose }: ResultDialogProps) {
  const scopeKey = useScopeKeyOptional();
  const selection = useMemo(() => jobSelection(task.meta), [task.meta]);
  const jobQuery = useQuery({
    queryKey: accountingSyncKeys.jobResult(scopeKey, task.id),
    queryFn: () => accountingSyncApi.getJob(task.id, selection),
    enabled: open,
    // A finished job does not change — one read serves every opening.
    staleTime: (query) => (isSyncJobFinished(query.state.data) ? Infinity : 0),
  });
  const job = jobQuery.data;
  // A card that lost track of its job may be opened while the job still runs.
  const stillRunning = Boolean(job) && !isSyncJobFinished(job);
  const summary =
    job && !stillRunning
      ? summarizeAccountingSyncRun(
          runOfSyncJob(job, meta.document, accountingSyncLabelsOf(task.id)),
          meta.document,
          meta.systemName,
        )
      : null;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={task.title}
      footer={
        <Button type="button" className="h-9 rounded-[10px]" onClick={onClose}>
          Done
        </Button>
      }
    >
      {summary ? (
        <div className="flex flex-col gap-3">
          <ul className="flex flex-col gap-1.5">
            {summary.lines.map((line) => {
              const { icon: Icon, className } = LINE_ICON[line.tone];
              return (
                <li key={line.text} className="flex items-start gap-2 text-sm/5 text-label">
                  <Icon className={cn("mt-0.5 size-4 shrink-0", className)} aria-hidden />
                  {/* The backend's own sentence can run long — the rest is on hover. */}
                  <TruncatedText lines={3} className="break-words">
                    {line.text}
                  </TruncatedText>
                </li>
              );
            })}
          </ul>
          {meta.leftOut > 0 ? (
            <p className="text-xs text-label-secondary">
              {meta.leftOut} more {meta.leftOut === 1 ? "belongs" : "belong"} to another platform
              and {meta.leftOut === 1 ? "was" : "were"} left as{" "}
              {meta.leftOut === 1 ? "it is" : "they are"}.
            </p>
          ) : null}
          {summary.problems.length > 0 ? (
            <ul className="flex max-h-60 flex-col divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {summary.problems.map((problem) => (
                <li key={problem.uuid} className="flex flex-col gap-0.5 px-3 py-2">
                  <span className="truncate text-sm font-medium text-label">{problem.label}</span>
                  <TruncatedText lines={2} className="text-xs break-words text-label-secondary">
                    {problem.message}
                  </TruncatedText>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : stillRunning ? (
        <p className="py-2 text-sm/5 text-label-secondary">
          This sync is still running at the server — its result is not in yet. The documents show it
          on their lists as they are answered.
        </p>
      ) : jobQuery.isError ? (
        <p className="py-2 text-sm/5 text-label-secondary">
          {getApiErrorMessage(jobQuery.error, "Couldn't load the result of this sync.")}
        </p>
      ) : (
        <div className="flex justify-center py-6" role="status">
          <Spinner className="size-5" />
        </div>
      )}
    </FormModal>
  );
}

export interface AccountingSyncTaskActionsProps {
  task: BackgroundTask;
}

/**
 * A sync's own buttons on its background-task card (`TaskProgressCard`'s
 * `actions`): "Stop" while it runs — the document in flight finishes, the rest
 * are not sent — and "Details" once it is over, the result per document.
 * Draws nothing for another kind of task.
 */
export function AccountingSyncTaskActions({ task }: AccountingSyncTaskActionsProps) {
  const meta = readAccountingSyncTaskMeta(task.meta);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const cancel = useMutation({
    mutationKey: ["accounting", "sync-job", "cancel"],
    mutationFn: () => accountingSyncApi.cancelJob(task.id, jobSelection(task.meta)),
    onError: (error) => showApiErrorToast(error, "Could not stop the sync."),
  });

  if (!meta) return null;

  if (isAccountingSyncTaskActive(task)) {
    // The stream speaks only when a document is answered — until then the
    // accepted request itself is what says "stopping".
    const stopping = cancel.isPending || cancel.isSuccess;
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className={CARD_BUTTON_CLASS}
        disabled={stopping}
        onClick={() => cancel.mutate()}
      >
        {stopping ? "Stopping…" : "Stop"}
      </Button>
    );
  }

  // A job the card lost track of has no result to show.
  if (task.status !== "completed" && task.status !== "failed") return null;
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className={CARD_BUTTON_CLASS}
        onClick={() => setDetailsOpen(true)}
      >
        Details
      </Button>
      <AccountingSyncResultDialog
        task={task}
        meta={meta}
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
      />
    </>
  );
}
