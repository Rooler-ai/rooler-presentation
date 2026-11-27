"use client";

import { useCallback, useState } from "react";
import { CalendarClock, FileText, MoreHorizontal } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { cn } from "@/shared/lib/cn";
import { ScopedLink, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { fileManagementGetFileUrl } from "@/shared/api/generated/file-management/file-management";

import { useSkipTaskMutation, useUncompleteTaskMutation } from "../hooks/use-task-mutations";
import {
  computeTaskActions,
  isBlockedOnScheduling,
  TASK_ACTION_LABEL,
  type TaskAction,
} from "../model/task-actions";
import { taskKindLabel } from "../model/separation";
import { TASK_STATUS_INFO } from "../model/status-config";
import { TASK_OWNER_INFO } from "./task-owner-info";
import { OffboardingTaskStatus, type OffboardingTaskInstanceRead } from "../model/types";
import { daysFromNow, formatDate, formatDateTime } from "../lib/format";

const YARD_VISIT_HREF = "/fleet/yard-visits";

export interface TaskInstanceRowProps {
  task: OffboardingTaskInstanceRead;
  onComplete: () => void;
  onBlock: () => void;
  onUpload: () => void;
  onApprove: () => void;
  onSchedule: () => void;
}

export function TaskInstanceRow({
  task,
  onComplete,
  onBlock,
  onUpload,
  onApprove,
  onSchedule,
}: TaskInstanceRowProps) {
  const statusInfo = TASK_STATUS_INFO[task.status];
  const kindLabel = taskKindLabel(task.kind);
  const StatusIcon = statusInfo.icon;
  const ownerInfo = TASK_OWNER_INFO[task.task_owner];
  const OwnerIcon = ownerInfo?.icon;

  const skipMutation = useSkipTaskMutation();
  const uncompleteMutation = useUncompleteTaskMutation();
  const [isOpeningFile, setIsOpeningFile] = useState(false);
  const canUpdateProcess = useCan(PERMISSIONS.OFFBOARDING_UPDATE);
  const canReadVisit = useCan(PERMISSIONS.YARD_VISIT_READ);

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
          case "schedule":
            onSchedule();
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
    [
      task.uuid,
      skipMutation,
      uncompleteMutation,
      onComplete,
      onBlock,
      onUpload,
      onApprove,
      onSchedule,
    ],
  );

  const actions = computeTaskActions(task);
  const isTerminal =
    task.status === OffboardingTaskStatus.completed ||
    task.status === OffboardingTaskStatus.skipped;
  const needsAppointment = isBlockedOnScheduling(task);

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
          {kindLabel ? (
            <span className="shrink-0 rounded-full bg-surface-secondary px-1.5 py-0.5 text-[10px] text-label-secondary">
              {kindLabel}
            </span>
          ) : null}
          {task.yard_visit_uuid && canReadVisit ? (
            <ScopedLink
              href={`${YARD_VISIT_HREF}/${task.yard_visit_uuid}`}
              className="shrink-0 text-[11px] text-label-secondary underline underline-offset-2 hover:text-label"
            >
              Open yard visit
            </ScopedLink>
          ) : null}
        </div>
        {task.blocker_reason && task.status === OffboardingTaskStatus.blocked ? (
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

      {/* Appointment chip — booked shows when/where; a task that needs one but
          doesn't have it reads as an outstanding action, since completion is
          blocked server-side until it's set. */}
      {task.scheduled_at ? (
        <button
          type="button"
          onClick={onSchedule}
          className={cn(
            "inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-border/60 bg-background px-2 py-0.5 text-[11px] text-foreground transition-colors",
            "hover:border-foreground/40 hover:bg-accent/40",
          )}
          aria-label="Reschedule appointment"
        >
          <CalendarClock className="h-3 w-3" />
          {formatDateTime(task.scheduled_at)}
          {task.scheduled_location ? ` · ${task.scheduled_location}` : ""}
        </button>
      ) : needsAppointment && !isTerminal ? (
        <button
          type="button"
          onClick={onSchedule}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-300/60 bg-amber-50/60 px-2 py-0.5 text-[11px] text-amber-800 transition-colors hover:bg-amber-100/60 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <CalendarClock className="h-3 w-3" />
          Needs appointment
        </button>
      ) : null}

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
            {actions.map((action) => {
              const disabled = action === "complete" && needsAppointment;
              return (
                <DropdownMenuItem
                  key={action}
                  disabled={disabled}
                  onClick={(e) => {
                    e.preventDefault();
                    if (disabled) return;
                    void handleAction(action);
                  }}
                  className={action === "block" ? "text-amber-700 dark:text-amber-300" : undefined}
                >
                  {disabled ? "Complete — schedule first" : TASK_ACTION_LABEL[action]}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="h-7 w-7" aria-hidden />
      )}
    </li>
  );
}
