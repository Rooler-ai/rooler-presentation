"use client";

import { Check, Flag, ListTodo } from "lucide-react";

import { cn } from "@/shared/lib/cn";

import type { OffboardingStageInstanceRead, OffboardingTaskInstanceRead } from "../model/types";
import { OffboardingTaskStatus } from "../model/types";
import { TaskInstanceRow } from "./task-instance-row";

export interface StageInstanceCardProps {
  stage: OffboardingStageInstanceRead;
  isFirst: boolean;
  isLast: boolean;
  /** Stage is the active checkpoint (current). */
  isCurrent: boolean;
  /** All required tasks resolved → stage is implicitly done. */
  isDone: boolean;
  onCompleteTask: (task: OffboardingTaskInstanceRead) => void;
  onBlockTask: (task: OffboardingTaskInstanceRead) => void;
  onUploadTask: (task: OffboardingTaskInstanceRead) => void;
  onApproveTask: (task: OffboardingTaskInstanceRead) => void;
  onScheduleTask: (task: OffboardingTaskInstanceRead) => void;
}

/**
 * Read-only stage card on the process timeline. The rail dot carries the
 * stage sequence number ("1", "2", …) for at-a-glance read; done stages
 * replace the number with a check; current stage gets a soft ring.
 */
export function StageInstanceCard({
  stage,
  isFirst,
  isLast,
  isCurrent,
  isDone,
  onCompleteTask,
  onBlockTask,
  onUploadTask,
  onApproveTask,
  onScheduleTask,
}: StageInstanceCardProps) {
  const tasks = [...(stage.tasks ?? [])].sort((a, b) => a.sequence - b.sequence);
  const completed = tasks.filter(
    (t) =>
      t.status === OffboardingTaskStatus.completed || t.status === OffboardingTaskStatus.skipped,
  ).length;
  const totalTasks = tasks.length;

  return (
    <div className="grid grid-cols-[48px_1fr] gap-3">
      {/* Rail column */}
      <div className="relative flex flex-col items-center">
        <span
          className={cn("w-px flex-none", isFirst ? "h-3 bg-transparent" : "h-3 bg-border")}
          aria-hidden
        />
        <span
          className={cn(
            "relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium tabular-nums",
            isCurrent && "bg-blue-500 text-white ring-2 ring-blue-500/30",
            isDone && "bg-emerald-500 text-white",
            !isCurrent &&
              !isDone &&
              "border-2 border-muted-foreground/40 bg-background text-muted-foreground",
          )}
          aria-hidden
        >
          {isDone ? <Check className="h-3 w-3" strokeWidth={3} /> : stage.sequence}
        </span>
        <span
          className={cn(
            "mt-2 whitespace-nowrap text-[10px] font-medium uppercase tracking-wider",
            isCurrent
              ? "text-blue-700 dark:text-blue-300"
              : isDone
                ? "text-emerald-700 dark:text-emerald-300"
                : "text-muted-foreground",
          )}
        >
          {isCurrent ? "Current" : isDone ? "Done" : "Pending"}
        </span>
        <span
          className={cn("mt-2 w-px flex-1", isLast ? "bg-transparent" : "bg-border")}
          aria-hidden
        />
      </div>

      {/* Stage content */}
      <div
        className={cn(
          "mb-4 rounded-lg border bg-background",
          isCurrent && "border-blue-300 dark:border-blue-700",
          !isCurrent && "border-border/60",
        )}
      >
        <div className="flex items-start gap-2 p-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-base font-medium text-foreground">{stage.title}</h3>
              {stage.is_final ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-foreground">
                  <Flag className="h-3 w-3" />
                  Final
                </span>
              ) : null}
            </div>
            {stage.description ? (
              <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                {stage.description}
              </p>
            ) : null}
          </div>
          {totalTasks > 0 ? (
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              <span className="text-foreground">{completed}</span>/{totalTasks}
            </span>
          ) : null}
        </div>

        <div className="border-t border-border/60 px-3 py-2">
          {tasks.length === 0 ? (
            <div className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground">
              <ListTodo className="h-4 w-4" />
              <span>No tasks in this stage.</span>
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {tasks.map((task) => (
                <TaskInstanceRow
                  key={task.uuid}
                  task={task}
                  onComplete={() => onCompleteTask(task)}
                  onBlock={() => onBlockTask(task)}
                  onUpload={() => onUploadTask(task)}
                  onApprove={() => onApproveTask(task)}
                  onSchedule={() => onScheduleTask(task)}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
