"use client";

import * as React from "react";

import { IconChevronDown } from "@/shared/ui/icons";
import { type TableDensity } from "@/shared/lib/data-grid-density";
import { cn } from "@/shared/lib/cn";

import { dataGridDensityStyles } from "../grid-styles";
import { UNGROUPED_LABEL } from "./row-grouping";

export type DataGridGroupRowProps = {
  label: string;
  count: number;
  collapsed: boolean;
  /** Line index in the grouped body — what the virtualizer measures by. */
  index: number;
  /** Last line of the body — drop the bottom border so it doesn't double the frame's. */
  isLast: boolean;
  gridTemplateColumns: string;
  showHorizontalBorders: boolean;
  density: TableDensity;
  onToggle: () => void;
  measureElement?: (el: HTMLElement | null) => void;
};

/**
 * The header line above a group of rows in a grouped grid (`DataGridTable
 * groupByColumnId`): "Name (count)" with a chevron, folding the group on
 * click. One band across every column; the label sticks to the left edge so
 * the group a row belongs to stays readable at any horizontal scroll offset.
 */
export function DataGridGroupRow({
  label,
  count,
  collapsed,
  index,
  isLast,
  gridTemplateColumns,
  showHorizontalBorders,
  density,
  onToggle,
  measureElement,
}: DataGridGroupRowProps) {
  const densityStyles = dataGridDensityStyles[density];

  return (
    <div
      role="row"
      ref={measureElement}
      data-index={index}
      className={cn(
        "group grid cursor-pointer select-none border-b bg-surface-secondary hover:bg-surface-tertiary",
        showHorizontalBorders ? "border-border" : "border-transparent",
        isLast && "border-b-0",
      )}
      style={{ gridTemplateColumns }}
      onClick={onToggle}
    >
      <div role="cell" className="col-span-full flex min-w-0 items-center">
        {/* A real button for the keyboard. Its click bubbles up to the row,
            which owns the toggle — one handler, no double fire. */}
        <button
          type="button"
          aria-expanded={!collapsed}
          className={cn(
            "sticky left-0 z-10 flex max-w-full cursor-pointer items-center gap-1.5 bg-surface-secondary px-2 font-medium text-label outline-none group-hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-ring",
            densityStyles.bodyCell,
            densityStyles.bodyText,
          )}
        >
          <IconChevronDown
            className={cn(
              "size-4 shrink-0 text-label-secondary transition-transform duration-150",
              collapsed && "-rotate-90",
            )}
          />
          <span className="truncate">{label === UNGROUPED_LABEL ? "Unassigned" : label}</span>
          <span className="text-label-secondary">({count})</span>
        </button>
      </div>
    </div>
  );
}
