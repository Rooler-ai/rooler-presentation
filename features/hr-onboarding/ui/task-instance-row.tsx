"use client";

import { useCallback, useState } from "react";
import { FileText, MoreHorizontal } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { cn } from "@/shared/lib/cn";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { fileManagementGetFileUrl } from "@/shared/api/generated/file-management/file-management";

import { useSkipTaskMutation, useUncompleteTaskMutation } from "../hooks/use-task-mutations";
import { computeTaskActions, TASK_ACTION_LABEL, type TaskAction } from "../model/task-actions";
import { TASK_STATUS_INFO } from "../model/status-config";
import { TASK_OWNER_INFO } from "./task-owner-info";
import { OnboardingTaskStatus, type OnboardingTaskInstanceRead } from "../model/types";
import { daysFromNow, formatDate } from "../lib/format";

export interface TaskInstanceRowProps {
  task: OnboardingTaskInstanceRead;
  onComplete: () => void;
  onBlock: () => void;
  onUpload: () => void;
  onApprove: () => void;
}

export function TaskInstanceRow({
  task,
  onComplete,
  onBlock,
  onUpload,
  onApprove,
}: TaskInstanceRowProps) {
  const statusInfo = TASK_STATUS_INFO[task.status];
  const StatusIcon = statusInfo.icon;
  const ownerInfo = TASK_OWNER_INFO[task.task_owner];
  const OwnerIcon = ownerInfo?.icon;

  const skipMutation = useSkipTaskMutation();
  const uncompleteMutation = useUncompleteTaskMutation();
  const [isOpeningFile, setIsOpeningFile] = useState(false);
  const canUpdateProcess = useCan(PERMISSIONS.ONBOARDING_UPDATE);

  /* A task carries a list of uploads now, not one — each gets its own chip so
     nothing beyond the first stays unreachable. */
  const documentUuids = task.document_uuids ?? [];

  const handleViewDocument = useCallback(
    async (documentUuid: string) => {
      if (isOpeningFile) return;
      setIsOpeningFile(true);
      try {
        const { url } = await fileManagementGetFileUrl(documentUuid);
        window.open(url, "_blank", "noopener,noreferrer");
      } catch (e) {
        showErrorToast(getErrorMessage(e));
      } finally {
        setIsOpeningFile(false);
      }
    },
    [isOpeningFile],
  );

  const handleAction = useCallback(
    async (action: TaskAction) => {
      try {
        switch (action) {
          case "complete":
            onComplete();
            return;
          case "block":
            onBlock();
            return;
          case "upload":
            onUpload();
            return;
          case "approve":
            onApprove();
            return;
          case "skip":
            await skipMutation.mutateAsync(task.uuid);
            showSuccessToast("Task skipped");
            return;
          case "uncomplete":
            await uncompleteMutation.mutateAsync(task.uuid);
            showSuccessToast("Task re-opened");
            return;
        }
      } catch (e) {
        showErrorToast(getErrorMessage(e));
      }
    },
    [task.uuid, skipMutation, uncompleteMutation, onComplete, onBlock, onUpload, onApprove],
  );

  const actions = computeTaskActions(task);
  const isTerminal =
    task.status === OnboardingTaskStatus.completed || task.status === OnboardingTaskStatus.skipped;

  // Due-date chip: green if completed (uses completed_at indirectly), amber/red
  // if overdue, plain if upcoming.
  const dueDays = daysFromNow(task.due_date);
  const overdue = task.is_overdue && !isTerminal;

  return (
    <li
      className={cn(
        "group flex items-center gap-3 rounded-md border border-transparent px-2 py-2",
        "hover:border-border hover:bg-accent/30",
      )}
    >
      <span
        className={cn(
          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
          statusInfo.badge,
        )}
        aria-label={statusInfo.label}
      >
        <StatusIcon className="h-3 w-3" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "truncate text-sm",
              isTerminal && "text-muted-foreground line-through",
              !isTerminal && "text-foreground",
            )}
          >
            {task.title}
          </span>
          {!task.is_required ? (
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Optional
            </span>
          ) : null}
        </div>
        {task.blocker_reason && task.status === OnboardingTaskStatus.blocked ? (
          <p className="mt-0.5 line-clamp-1 text-xs text-amber-700 dark:text-amber-300">
            Blocked: {task.blocker_reason}
          </p>
        ) : task.description ? (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{task.description}</p>
        ) : null}
      </div>

      <div className="flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
        {task.due_date ? (
          <span
            className={cn(
              "whitespace-nowrap",
              overdue && "font-medium text-rose-600 dark:text-rose-400",
            )}
          >
            {overdue
              ? `Overdue · ${formatDate(task.due_date)}`
              : dueDays !== null && dueDays <= 3 && dueDays >= 0
                ? `Due in ${dueDays}d`
                : `Due ${formatDate(task.due_date)}`}
          </span>
        ) : null}
      </div>

      {documentUuids.map((documentUuid, index) => (
        <button
          key={documentUuid}
          type="button"
          onClick={() => void handleViewDocument(documentUuid)}
          disabled={isOpeningFile}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border border-border/60 bg-background px-2 py-0.5 text-[11px] text-foreground transition-colors",
            "hover:border-foreground/40 hover:bg-accent/40",
            task.document_approved === true &&
              "border-emerald-300/60 bg-emerald-50/60 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200",
            task.document_approved === false &&
              "border-rose-300/60 bg-rose-50/60 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200",
          )}
          aria-label="Open uploaded document"
        >
          <FileText className="h-3 w-3" />
          {isOpeningFile
            ? "Opening…"
            : documentUuids.length > 1
              ? `File ${index + 1}`
              : "View file"}
        </button>
      ))}

      {OwnerIcon ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
          <OwnerIcon className="h-3 w-3" />
          {ownerInfo.label}
        </span>
      ) : null}

      {actions.length > 0 && canUpdateProcess ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 opacity-60 transition-opacity group-hover:opacity-100"
              aria-label="Task actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {actions.map((action) => (
              <DropdownMenuItem
                key={action}
                onClick={(e) => {
                  e.preventDefault();
                  void handleAction(action);
                }}
                className={action === "block" ? "text-amber-700 dark:text-amber-300" : undefined}
              >
                {TASK_ACTION_LABEL[action]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="h-7 w-7" aria-hidden />
      )}
    </li>
  );
}
