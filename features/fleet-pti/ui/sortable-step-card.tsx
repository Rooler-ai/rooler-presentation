"use client";

import type { ReactNode } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { IconDotsVertical2, IconEdit02, IconImage01, IconTrash01 } from "@/shared/ui/icons";

import { RESPONSE_TYPE_LABELS } from "../model/labels";
import type { DraftStep } from "../model/builder-state";

export interface SortableStepCardProps {
  step: DraftStep;
  index: number;
  onEdit: () => void;
  onDelete: () => void;
}

function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-[10px] border border-line bg-surface px-2.5 text-xs font-medium whitespace-nowrap text-label-secondary",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** One template step (Figma 6524:124970): drag handle + number, label and
 * chips, the instruction photo (or its placeholder), then edit / delete. */
export function SortableStepCard({ step, index, onEdit, onDelete }: SortableStepCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: step.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const photo = step.example_image_urls[0];

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-stretch overflow-hidden rounded-2xl border border-line bg-surface-card"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder"
        className="flex w-[72px] shrink-0 cursor-grab touch-none flex-col items-center justify-center gap-1 border-r border-line p-3 text-label-secondary active:cursor-grabbing"
      >
        <IconDotsVertical2 className="size-5" aria-hidden="true" />
        <span className="text-base font-semibold tabular-nums">{index + 1}</span>
      </button>

      <div className="flex w-[368px] shrink-0 flex-col justify-center gap-1 border-r border-line px-4 py-3">
        <span className="truncate text-base font-medium text-label">
          {step.label || "Untitled step"}
        </span>
        <div className="flex flex-wrap items-center gap-1">
          <Chip>{RESPONSE_TYPE_LABELS[step.response_type]}</Chip>
          {step.is_required ? <Chip className="text-primary">Required</Chip> : null}
          {step.max_photos > 0 ? (
            <Chip>
              <IconImage01 className="size-3.5" aria-hidden="true" />
              {step.min_photos}-{step.max_photos}
            </Chip>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 items-center justify-end px-4 py-3">
        {photo ? (
          <div className="size-[52px] shrink-0 overflow-hidden rounded-xl border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="" className="h-full w-full object-cover" />
          </div>
        ) : (
          <div className="flex size-[52px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-line bg-surface p-1 text-center">
            <IconImage01 className="size-3.5 text-label-secondary" aria-hidden="true" />
            <span className="text-[10px] leading-tight font-medium text-label-secondary">
              No photo
            </span>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 border-l border-line px-4 py-3">
        <Button
          type="button"
          variant="outline"
          className="size-8 cursor-pointer rounded-full p-0 shadow-none"
          onClick={onEdit}
          aria-label="Edit step"
        >
          <IconEdit02 className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="outline"
          className="size-8 cursor-pointer rounded-full p-0 shadow-none"
          onClick={onDelete}
          aria-label="Delete step"
        >
          <IconTrash01 className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
