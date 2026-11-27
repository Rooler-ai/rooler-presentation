"use client";

import * as React from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";

import { cn } from "@/shared/lib/cn";

export interface SortableOrderListItem {
  /** Stable id — also what `onReorder` hands back. */
  id: string;
  label: React.ReactNode;
  /** Optional slot before the label (a status dot, an icon). */
  leading?: React.ReactNode;
  /**
   * Optional slot after the label (a remove button). Pointer and key presses
   * inside it stay its own — they never start a drag.
   */
  trailing?: React.ReactNode;
}

export interface SortableOrderListProps {
  /** Items in their current order. */
  items: readonly SortableOrderListItem[];
  /** Called with the full id list in its new order after a drop. */
  onReorder: (orderedIds: string[]) => void;
  /** Accessible name of the list, also used in the per-row drag labels. */
  ariaLabel?: string;
  className?: string;
}

const SortableOrderRow = ({
  item,
  listLabel,
}: {
  item: SortableOrderListItem;
  listLabel: string;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  // Translate, not Transform: sortable adds a scale when hovering rows of a
  // different height, which reads as the dragged row squashing.
  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      aria-label={`Drag to reorder ${listLabel} item ${item.id}`}
      className="group flex min-h-8 cursor-grab touch-none items-center gap-0.5 rounded-sm py-0.5 pl-0.5 pr-2 text-sm outline-none hover:bg-accent/60 active:cursor-grabbing"
    >
      <span
        className="pointer-events-none flex size-7 shrink-0 items-center justify-center"
        aria-hidden
      >
        <GripVertical className="size-4 shrink-0 text-neutral-300 transition-colors group-hover:text-foreground" />
      </span>
      {item.leading ? (
        <span className="flex shrink-0 items-center justify-center pr-1.5">{item.leading}</span>
      ) : null}
      <span className="min-w-0 flex-1 truncate text-foreground">{item.label}</span>
      {item.trailing ? (
        <span
          className="flex shrink-0 items-center"
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          {item.trailing}
        </span>
      ) : null}
    </div>
  );
};

/**
 * A plain drag-to-reorder list of rows — the same grip-handle rows as the
 * Columns page of Table Settings, for any ordered preference (status order,
 * tab order). Presentation only: the order lives with the caller, which
 * receives the whole id list on every drop.
 */
export function SortableOrderList({
  items,
  onReorder,
  ariaLabel = "Reorder",
  className,
}: SortableOrderListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = React.useMemo(() => items.map((item) => item.id), [items]);

  const handleDragEnd = React.useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = ids.indexOf(String(active.id));
      const newIndex = ids.indexOf(String(over.id));
      if (oldIndex === -1 || newIndex === -1) return;
      onReorder(arrayMove(ids, oldIndex, newIndex));
    },
    [ids, onReorder],
  );

  if (items.length === 0) return null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div role="list" aria-label={ariaLabel} className={cn("flex flex-col", className)}>
          {items.map((item) => (
            <SortableOrderRow key={item.id} item={item} listLabel={ariaLabel} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
