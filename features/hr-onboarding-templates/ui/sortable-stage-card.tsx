"use client";

import { useMemo } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CirclePlus, Flag, GripVertical, ListTodo, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

import type { DraftStage } from "../model/builder-state";
import { SortableTaskRow } from "./sortable-task-row";

export interface SortableStageCardProps {
  stage: DraftStage;
  isFirst: boolean;
  isLast: boolean;
  /** Cumulative day this stage opens on (1-based). */
  dayStart: number;
  /** End day (inclusive). When `null`, the stage has no duration estimate. */
  dayEnd: number | null;
  onEdit: () => void;
  onDelete: () => void;
  onAddTask: () => void;
  onEditTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onReorderTasks: (event: DragEndEvent) => void;
}

export function SortableStageCard({
  stage,
  isFirst,
  isLast,
  dayStart,
  dayEnd,
  onEdit,
  onDelete,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onReorderTasks,
}: SortableStageCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stage.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  } as const;

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const taskIds = useMemo(() => stage.tasks.map((t) => t.id), [stage.tasks]);

  const dayLabel =
    dayEnd === null || dayEnd === dayStart ? `Day ${dayStart}` : `Day ${dayStart}–${dayEnd}`;

  return (
    <div ref={setNodeRef} style={style} className="grid grid-cols-[48px_1fr] gap-3">
      {/* Timeline rail */}
      <div className="relative flex flex-col items-center">
        {/* Line above */}
        <span
          className={cn("w-px flex-none", isFirst ? "h-3 bg-transparent" : "h-3 bg-border")}
          aria-hidden
        />

        {/* Dot — filled when final, ringed otherwise */}
        <span
          className={cn(
            "relative z-10 flex h-3 w-3 shrink-0 items-center justify-center rounded-full",
            stage.is_final ? "bg-foreground" : "border-2 border-foreground/60 bg-background",
          )}
          aria-hidden
        />

        {/* Day chip — the signature element. Small, sideways, sets the rail apart. */}
        <span className="mt-2 whitespace-nowrap text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {dayLabel}
        </span>

        {/* Line below — flex-1 so it fills to the next stage */}
        <span
          className={cn("mt-2 w-px flex-1", isLast ? "bg-transparent" : "bg-border")}
          aria-hidden
        />
      </div>

      {/* Stage card — light chrome. The rail is the structural device; the
          card is just a quiet container with a thin border so action targets
          stay legible. No shadow, no card-tint background. */}
      <div className="group/stage mb-4 rounded-lg border border-border/60 bg-background hover:border-border">
        {/* Stage header */}
        <div className="flex items-start gap-2 p-3">
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="mt-0.5 cursor-grab text-muted-foreground/60 hover:text-muted-foreground active:cursor-grabbing"
            aria-label="Reorder stage"
          >
            <GripVertical className="h-4 w-4" />
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-base font-medium text-foreground">
                {stage.title || (
                  <span className="text-muted-foreground italic">Untitled stage</span>
                )}
              </h3>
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

          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onEdit}
              aria-label="Edit stage"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-destructive hover:text-destructive"
              onClick={onDelete}
              aria-label="Delete stage"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Tasks — minimal separator (border-top, no tinted background) so the
            tasks read as a continuation of the stage rather than a sub-panel. */}
        <div className="border-t border-border/60 px-3 py-2">
          {stage.tasks.length === 0 ? (
            <div className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground">
              <ListTodo className="h-4 w-4" />
              <span>No tasks in this stage yet.</span>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onReorderTasks}
            >
              <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
                <ul className="flex flex-col gap-0.5">
                  {stage.tasks.map((task) => (
                    <SortableTaskRow
                      key={task.id}
                      task={task}
                      onEdit={() => onEditTask(task.id)}
                      onDelete={() => onDeleteTask(task.id)}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}

          <div className="mt-1 px-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-fit gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={onAddTask}
            >
              <CirclePlus className="h-3.5 w-3.5" />
              Add task
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
