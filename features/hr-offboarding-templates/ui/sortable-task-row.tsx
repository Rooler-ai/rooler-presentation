"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CalendarClock,
  CheckCircle2,
  FileText,
  GripVertical,
  Pencil,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

import { TASK_KIND_INFO, TASK_OWNER_INFO } from "../model/labels";
import type { DraftTask } from "../model/builder-state";

export interface SortableTaskRowProps {
  task: DraftTask;
  onEdit: () => void;
  onDelete: () => void;
}

export function SortableTaskRow({ task, onEdit, onDelete }: SortableTaskRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  } as const;

  const ownerInfo = TASK_OWNER_INFO[task.task_owner];
  const OwnerIcon = ownerInfo?.icon;

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex items-center gap-2 rounded-md border border-transparent px-2 py-1.5",
        "hover:border-border hover:bg-accent/40",
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
        aria-label="Reorder task"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <span
        className={cn(
          "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
          task.is_required
            ? "border-foreground/30 text-foreground/40"
            : "border-dashed border-muted-foreground/40 text-muted-foreground/30",
        )}
        aria-hidden
      >
        <CheckCircle2 className="h-3 w-3 opacity-0" />
      </span>

      <button
        type="button"
        onClick={onEdit}
        className="flex-1 truncate text-left text-sm text-foreground hover:underline"
      >
        {task.title || <span className="text-muted-foreground italic">Untitled task</span>}
      </button>

      <div className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
        {task.due_days_from_stage_entry !== null ? (
          <span className="tabular-nums">D+{task.due_days_from_stage_entry}</span>
        ) : null}
        {task.requires_document_upload ? (
          <FileText className="h-3.5 w-3.5" aria-label="Requires document" />
        ) : null}
        {task.requires_approval ? (
          <ShieldCheck className="h-3.5 w-3.5" aria-label="Requires approval" />
        ) : null}
        {task.requires_scheduling ? (
          <CalendarClock className="h-3.5 w-3.5" aria-label="Requires appointment" />
        ) : null}
      </div>

      {task.kind !== "general" ? (
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
          {TASK_KIND_INFO[task.kind].label}
        </span>
      ) : null}

      {OwnerIcon ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
          <OwnerIcon className="h-3 w-3" />
          {ownerInfo.label}
        </span>
      ) : null}

      <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onEdit}
          aria-label="Edit task"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-destructive hover:text-destructive"
          onClick={onDelete}
          aria-label="Delete task"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </li>
  );
}
