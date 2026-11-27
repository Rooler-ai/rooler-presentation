"use client";

import type { ReactNode } from "react";

import type { LoadTaskPriority } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  PriorityFlag,
  TASK_PRIORITIES,
  TASK_PRIORITY_CLASS,
  TASK_PRIORITY_LABELS,
} from "@/shared/ui";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/shared/ui/components/select";
import { IconFlag02 } from "@/shared/ui/icons";

/**
 * The task's priority as a chip: the flag in the priority's colour, the name
 * next to it in the `md` size the form rows use (the card shows the flag
 * alone). The same four values and colours as the company task board.
 */
export function PriorityChip({
  priority,
  size = "sm",
  disabled,
}: {
  priority: LoadTaskPriority;
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  return (
    <span
      title={TASK_PRIORITY_LABELS[priority]}
      className={cn(
        "flex shrink-0 items-center gap-1 rounded-lg border border-line font-medium text-label-secondary",
        size === "md" ? "h-8 rounded-[10px] px-2 text-sm" : "h-6 px-1.5 text-sm",
        disabled && "opacity-70",
      )}
    >
      <IconFlag02 className={cn("size-4 shrink-0", TASK_PRIORITY_CLASS[priority])} aria-hidden />
      {size === "md" ? TASK_PRIORITY_LABELS[priority] : null}
    </span>
  );
}

/**
 * Change a task's priority from a chip (the card, the inline form) or any
 * trigger: a Select listing the four priorities behind their flags, the same
 * rows the company task board's priority select shows.
 */
export function LoadTaskPriorityPicker({
  value,
  onChange,
  children,
  triggerClassName,
}: {
  value: LoadTaskPriority;
  onChange: (priority: LoadTaskPriority) => void;
  /** The trigger's content — a `PriorityChip`, or the dialog's editable value. */
  children: ReactNode;
  triggerClassName?: string;
}) {
  return (
    <Select value={value} onValueChange={(next) => onChange(next as LoadTaskPriority)}>
      <SelectTrigger
        aria-label={`Priority: ${TASK_PRIORITY_LABELS[value]}. Change`}
        className={cn(
          "h-auto w-auto gap-0 rounded-lg border-0 p-0 shadow-none focus-visible:ring-0 data-[state=open]:ring-2 data-[state=open]:ring-primary-disabled-light [&>svg]:hidden",
          triggerClassName,
        )}
      >
        {children}
      </SelectTrigger>
      <SelectContent align="start">
        {TASK_PRIORITIES.map((priority) => (
          <SelectItem key={priority} value={priority}>
            <PriorityFlag priority={priority} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
