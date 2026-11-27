"use client";

import * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Header, RowData } from "../table-features";
import { ArrowDown, ArrowUp, Check, EyeOff, GripVertical, Pin, PinOff } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { type TableDensity } from "@/shared/lib/data-grid-density";
import {
  tableDropdownMenuContentClassName,
  tableDropdownMenuContentProps,
  tableDropdownMenuItemIconClassName,
} from "@/shared/ui/table-toolbar/table-dropdown-menu";
import { cn } from "@/shared/lib/cn";

import { sanitizeDataGridColumnIdForCss } from "../column-dnd-visual";
import { useDataGridColumnDnDGridRootRef } from "../column-dnd-grid-root-context";
import { dataGridDensityStyles, dataGridHeaderBase } from "../grid-styles";

export type DataGridHeaderCellProps<TData extends RowData> = {
  header: Header<TData, unknown>;
  content: React.ReactNode;
  showVerticalBorders: boolean;
  density: TableDensity;
};

export function DataGridHeaderCell<TData extends RowData>({
  header,
  content,
  showVerticalBorders,
  density,
}: DataGridHeaderCellProps<TData>) {
  const densityStyles = dataGridDensityStyles[density];

  const isSelect = header.column.id === "select";
  const disableColumnReorder = Boolean(header.column.columnDef.meta?.disableColumnReorder);

  const table = header.getContext().table;
  const pinnedLeft = table.options.meta?.pinnedLeft ?? [];
  const isPinnedLeft = pinnedLeft.includes(header.column.id);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: header.column.id,
    disabled: isSelect || disableColumnReorder || isPinnedLeft,
  });

  const columnDnDGridRootRef = useDataGridColumnDnDGridRootRef();
  const sortableDisabled = isSelect || disableColumnReorder || isPinnedLeft;
  // `meta.flush`: the header draws its own inner grid edge to edge.
  const flush = header.column.columnDef.meta?.flush === true;
  const showDragHandle = !disableColumnReorder && !isPinnedLeft && !flush;

  React.useLayoutEffect(() => {
    const root = columnDnDGridRootRef?.current;
    if (!root) return;

    const safe = sanitizeDataGridColumnIdForCss(header.column.id);
    const prefix = `--dg-col-dnd-${safe}`;

    if (sortableDisabled) {
      root.style.removeProperty(`${prefix}-x`);
      root.style.removeProperty(`${prefix}-y`);
      root.style.removeProperty(`${prefix}-opacity`);
      root.style.removeProperty(`${prefix}-transition`);
      return;
    }

    const x = transform?.x ?? 0;
    const y = transform?.y ?? 0;
    root.style.setProperty(`${prefix}-x`, `${x}px`);
    root.style.setProperty(`${prefix}-y`, `${y}px`);
    root.style.setProperty(`${prefix}-opacity`, isDragging ? "0.5" : "1");
    if (transition) {
      root.style.setProperty(`${prefix}-transition`, transition);
    } else {
      root.style.removeProperty(`${prefix}-transition`);
    }

    return () => {
      root.style.removeProperty(`${prefix}-x`);
      root.style.removeProperty(`${prefix}-y`);
      root.style.removeProperty(`${prefix}-opacity`);
      root.style.removeProperty(`${prefix}-transition`);
    };
  }, [columnDnDGridRootRef, header.column.id, isDragging, sortableDisabled, transform, transition]);

  const tableMeta = table.options.meta;
  const stickyEndPinned = tableMeta?.stickyEndByColumnId?.[header.column.id];
  const stickyStart =
    stickyEndPinned == null
      ? table.options.meta?.stickyStartByColumnId?.[header.column.id]
      : undefined;
  const stickyEndLeadingBorder = stickyEndPinned?.leadingBorder !== false;
  const stickyEndDividerAfter = Boolean(stickyEndPinned?.dividerAfter);
  const allowPin =
    Boolean(tableMeta?.enableUserPinLeftControls) &&
    !isSelect &&
    stickyEndPinned == null &&
    header.column.columnDef.meta?.disableUserPinLeft !== true;

  const handlePinLeft = () => tableMeta?.toggleColumnPinLeft?.(header.column.id);
  const columnMeta = header.column.columnDef.meta;
  const pinRightRailColumn = columnMeta?.pinRight === true;
  const canPinRightByMeta = columnMeta?.pinRight === true || columnMeta?.stickyEnd != null;
  const allowPinRight = Boolean(tableMeta?.enableUserPinRightControls) && canPinRightByMeta;
  const isUnpinnedRight = Boolean(tableMeta?.unpinnedRight?.includes(header.column.id));
  const handlePinRight = () => tableMeta?.toggleColumnPinRight?.(header.column.id);

  const canSort = header.column.getCanSort();
  const canHide = header.column.getCanHide();
  const hasColumnMenu = canSort || allowPin || allowPinRight || canHide;
  const sorted = header.column.getIsSorted();

  const handleSortAsc = () => {
    header.column.toggleSorting(false);
  };

  const handleSortDesc = () => {
    header.column.toggleSorting(true);
  };

  const handleClearSort = () => {
    header.column.clearSorting();
  };

  const handleHideColumn = () => {
    header.column.toggleVisibility(false);
  };

  const renderTitleBlock = () => {
    if (!hasColumnMenu) {
      return (
        <div className="flex min-w-0 flex-1 items-center">
          <div
            className={cn(
              "min-w-0 flex-1 truncate pr-1 text-left font-medium text-muted-foreground",
              densityStyles.headerTitle,
            )}
          >
            {content}
          </div>
        </div>
      );
    }

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex min-h-8 min-w-0 flex-1 items-center gap-1 rounded-md px-1 text-left font-medium text-muted-foreground outline-none",
              densityStyles.headerTitle,
              "hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
            )}
            aria-label="Column menu"
          >
            <span className="min-w-0 flex-1 truncate">{content}</span>
            {sorted === "asc" ? (
              <ArrowUp className="size-3.5 shrink-0 text-muted-foreground/80" aria-hidden />
            ) : null}
            {sorted === "desc" ? (
              <ArrowDown className="size-3.5 shrink-0 text-muted-foreground/80" aria-hidden />
            ) : null}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          {...tableDropdownMenuContentProps}
          className={tableDropdownMenuContentClassName}
        >
          {canSort ? (
            <>
              <DropdownMenuItem onSelect={handleSortAsc}>
                <ArrowUp className={tableDropdownMenuItemIconClassName} aria-hidden />
                Sort ascending
                {sorted === "asc" ? <Check className="ms-auto size-4" aria-hidden /> : null}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleSortDesc}>
                <ArrowDown className={tableDropdownMenuItemIconClassName} aria-hidden />
                Sort descending
                {sorted === "desc" ? <Check className="ms-auto size-4" aria-hidden /> : null}
              </DropdownMenuItem>
              {sorted ? (
                <DropdownMenuItem onSelect={handleClearSort}>Clear sort</DropdownMenuItem>
              ) : null}
            </>
          ) : null}
          {allowPin ? (
            <DropdownMenuItem onSelect={handlePinLeft}>
              {isPinnedLeft ? (
                <PinOff className={tableDropdownMenuItemIconClassName} aria-hidden />
              ) : (
                <Pin className={tableDropdownMenuItemIconClassName} aria-hidden />
              )}
              {isPinnedLeft ? "Unpin from left" : "Pin to left"}
            </DropdownMenuItem>
          ) : null}
          {allowPinRight ? (
            <DropdownMenuItem onSelect={handlePinRight}>
              {isUnpinnedRight ? (
                <Pin className={tableDropdownMenuItemIconClassName} aria-hidden />
              ) : (
                <PinOff className={tableDropdownMenuItemIconClassName} aria-hidden />
              )}
              {isUnpinnedRight ? "Pin to right" : "Unpin from right"}
            </DropdownMenuItem>
          ) : null}
          {canHide ? (
            <DropdownMenuItem onSelect={handleHideColumn}>
              <EyeOff className={tableDropdownMenuItemIconClassName} aria-hidden />
              Hide column
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  return (
    <div
      ref={setNodeRef}
      style={{
        position: "sticky",
        top: 0,
        left: isSelect ? 0 : stickyStart?.offsetLeft,
        right: stickyEndPinned?.offsetRight,
        zIndex: isSelect
          ? 26
          : stickyEndPinned
            ? (stickyEndPinned.zIndex ?? 10) + 2
            : stickyStart
              ? (stickyStart.zIndex ?? 2) + 2
              : 2,
        transform: transform ? CSS.Translate.toString(transform) : undefined,
        transition,
        opacity: isDragging ? 0.5 : 1,
      }}
      className={cn(
        dataGridHeaderBase,
        "relative whitespace-nowrap align-middle flex items-center gap-0.5",
        showDragHandle && "select-none",
        "cursor-default",
        densityStyles.headerCell,
        "transition-colors duration-75",
        stickyStart ? "px-2" : "pr-2",
        isSelect && "justify-center px-0",
        flush && "items-stretch !p-0",
        // As the body's `grow` cells: a long title must not widen the track past the leftover.
        header.column.columnDef.meta?.grow === true && "contain-inline-size",
        // A pinned header cell keeps the header's own background (opaque, so it
        // still covers the columns scrolling under it): the frames draw the
        // pinned Actions header in the same grey as the rest of the row.
        showVerticalBorders && !stickyEndPinned && "border-r border-border",
        showVerticalBorders && stickyEndPinned && pinRightRailColumn && "border-r border-border",
        showVerticalBorders &&
          stickyEndPinned &&
          pinRightRailColumn &&
          stickyEndLeadingBorder &&
          "border-l border-border",
        showVerticalBorders &&
          stickyEndPinned &&
          !pinRightRailColumn &&
          stickyEndLeadingBorder &&
          "before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-border",
        showVerticalBorders &&
          stickyEndPinned &&
          !pinRightRailColumn &&
          stickyEndDividerAfter &&
          "after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-border",
      )}
    >
      {showDragHandle ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            "shrink-0 cursor-grab touch-none rounded-md active:cursor-grabbing",
            densityStyles.dragHandle,
          )}
          aria-label="Reorder column"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4 text-muted-foreground" aria-hidden />
        </Button>
      ) : null}

      {flush ? (
        <div className="flex min-w-0 flex-1 self-stretch">{content}</div>
      ) : (
        <div className="relative flex min-w-0 flex-1 items-stretch">{renderTitleBlock()}</div>
      )}

      {header.column.getCanResize() ? (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={`Resize column ${header.column.id}`}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            const id = header.column.id;
            const min = header.column.columnDef.minSize ?? 72;
            const max = header.column.columnDef.maxSize ?? 640;
            const delta = e.key === "ArrowLeft" ? -10 : 10;
            const next = Math.min(max, Math.max(min, header.column.getSize() + delta));
            table.setColumnSizing((prev) => ({ ...prev, [id]: next }));
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            header.getResizeHandler()(e);
          }}
          className={cn(
            "absolute right-0 top-0 z-20 h-full w-2 cursor-col-resize select-none touch-none hover:bg-primary/40",
            header.column.getIsResizing() ? "bg-primary/70" : "bg-transparent",
          )}
        />
      ) : null}
    </div>
  );
}
