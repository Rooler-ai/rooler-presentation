"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  ListGroup,
  ListHeader,
  ListItem,
  ListItems,
  ListProvider,
  type DragEndEvent,
} from "@/shared/ui/components/list";
import { revertOnFailedMove, type OptimisticMoveResult } from "./optimistic-move";

export interface ListGroupDef {
  /** Stable group id — also the value persisted when an item is dropped here. */
  id: string;
  label: string;
  /** Dot color (hex/css) shown in the group header. */
  color?: string;
}

export interface ListViewProps<T> {
  groups: ListGroupDef[];
  items: T[];
  getId: (item: T) => string;
  /** Which group an item currently belongs to (must match a group id). */
  getGroup: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /**
   * Fired once when an item is dropped into a DIFFERENT group. Return the save's
   * promise (`mutateAsync`) or `false` and the row goes back when the save fails.
   */
  onItemMove?: (itemId: string, toGroup: string) => OptimisticMoveResult;
  className?: string;
}

type Row<T> = { id: string; group: string; item: T };

const DEFAULT_DOT = "#64748b";

/**
 * Generic, reusable grouped list with vertical drag-and-drop between groups —
 * the read-friendly sibling of `KanbanView`, on the kibo-ui list primitive
 * (`shared/ui/components/list`). Seeds local state from `items` (server state),
 * applies an optimistic move and calls `onItemMove` so the caller can persist.
 */
export function ListView<T>({
  groups,
  items,
  getId,
  getGroup,
  renderItem,
  onItemMove,
  className,
}: ListViewProps<T>) {
  const [data, setData] = useState<Row<T>[]>([]);

  const getIdRef = useRef(getId);
  const getGroupRef = useRef(getGroup);
  getIdRef.current = getId;
  getGroupRef.current = getGroup;

  useEffect(() => {
    setData(
      items.map((item) => ({ id: getIdRef.current(item), group: getGroupRef.current(item), item })),
    );
  }, [items]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) {
      return;
    }
    const id = String(active.id);
    const toGroup = String(over.id);
    const row = data.find((d) => d.id === id);
    if (row && row.group !== toGroup && groups.some((g) => g.id === toGroup)) {
      setData((prev) => prev.map((d) => (d.id === id ? { ...d, group: toGroup } : d)));
      revertOnFailedMove(onItemMove?.(id, toGroup), () =>
        setData((prev) => prev.map((d) => (d.id === id ? { ...d, group: row.group } : d))),
      );
    }
  };

  return (
    <ListProvider onDragEnd={handleDragEnd} className={className}>
      {groups.map((group) => {
        const rows = data.filter((d) => d.group === group.id);
        return (
          <ListGroup id={group.id} key={group.id}>
            <ListHeader>
              <div className="flex shrink-0 items-center gap-2 bg-foreground/5 p-3">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: group.color ?? DEFAULT_DOT }}
                />
                <p className="m-0 text-sm font-semibold">{group.label}</p>
                <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                  {rows.length}
                </span>
              </div>
            </ListHeader>
            <ListItems>
              {rows.map((row, index) => (
                <ListItem key={row.id} id={row.id} name={row.id} index={index} parent={group.id}>
                  {renderItem(row.item)}
                </ListItem>
              ))}
            </ListItems>
          </ListGroup>
        );
      })}
    </ListProvider>
  );
}
