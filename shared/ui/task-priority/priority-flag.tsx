import type { TaskPriority } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";

import { IconFlag02 } from "../icons";
import { TASK_PRIORITY_CLASS, TASK_PRIORITY_LABELS } from "./task-priority";

/**
 * A priority by name behind its flag, the flag in the priority's colour — the
 * one way a priority is drawn: in a task's dialog, and in every priority
 * select's list and value (the task board and the load page alike).
 */
export function PriorityFlag({ priority }: { priority: TaskPriority }) {
  return (
    <span className="flex items-center gap-1.5">
      <IconFlag02 className={cn("size-4 shrink-0", TASK_PRIORITY_CLASS[priority])} aria-hidden />
      <span className="text-label">{TASK_PRIORITY_LABELS[priority]}</span>
    </span>
  );
}
