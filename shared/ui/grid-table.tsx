"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { useRememberedValue } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Table, tableGridLinesClass } from "@/shared/ui/components/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

/**
 * The embedded child-record grid of the design refresh (Figma 4334:87478 — the
 * Teams / Members cards of a department, the task-lines card): a 12px-rounded
 * `line` frame, a 44px `surface-secondary` header, `line` dividers between every
 * column and row. For a handful of rows that live INSIDE a detail page or a
 * modal — a list page with search, filters and paging is `DataGridTable`.
 *
 * The frame is its own sideways scroller: below `minWidth` the table scrolls
 * instead of squeezing its columns, and the host column must be `min-w-0` or the
 * table will push its siblings out instead (this is what broke the maintenance
 * dialog). No `overflow-hidden` — the header corners are rounded by hand so
 * portaled popovers inside cells are never clipped.
 */
export function GridTable({
  minWidth,
  className,
  children,
}: {
  /** Tailwind min-width class for the table, e.g. `min-w-[720px]`. */
  minWidth?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-xl border border-line [&_thead_th:first-child]:rounded-tl-xl [&_thead_th:last-child]:rounded-tr-xl",
        className,
      )}
    >
      <Table className={cn("table-fixed", minWidth, tableGridLinesClass)}>{children}</Table>
    </div>
  );
}

/** Header cell: 44px, 14/20 semibold, tertiary label. Put `bg-surface-secondary` on the `TableHeader`. */
export const gridTableHeadCellClass = "h-11 px-3 text-sm/5 font-semibold text-label-tertiary";

/** Body cell: 40px row, 14/20 medium. */
export const gridTableBodyCellClass =
  "h-10 overflow-hidden px-4 py-0 text-sm/5 font-medium text-label";

/**
 * The 30px round icon button of a grid row's Actions cell (edit, delete) —
 * `surface-secondary` fill, `line` border, a tooltip that doubles as its name.
 */
export function GridRowIconButton({
  label,
  destructive,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "variant" | "size" | "aria-label"> & {
  label: string;
  destructive?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label={label}
          className={cn(
            "size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary p-0 text-label [&_svg]:size-4",
            destructive ? "hover:text-status-red" : "hover:text-primary",
            className,
          )}
          {...props}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** One column of a resizable {@link GridTable}: its id and starting width. */
export interface GridTableColumnWidth {
  id: string;
  /** Starting width in px; `null` = the column takes whatever is left (make it the last one). */
  width: number | null;
  /** Floor for a drag; 60px unless the column says otherwise. */
  minWidth?: number;
}

const DEFAULT_MIN_COLUMN_WIDTH = 60;

/**
 * Column widths for a resizable {@link GridTable}: the defaults, the user's
 * drags on top of them, and — given a `storageKey` — the last widths this
 * browser saw, so a table stays the way it was left. Pair the result with
 * {@link GridTableColGroup} (which sizes the columns) and one
 * {@link GridTableResizeHandle} per resizable header cell.
 *
 * `storageKey` is the FULL key (`grid-table:<table>:widths`); the caller adds
 * any user / company scope it needs, like `useRememberedValue`.
 */
export function useGridTableColumnWidths(
  columns: GridTableColumnWidth[],
  storageKey: string | null = null,
) {
  // `read` / `write` are stable callbacks; the object around them is not, so
  // the effect must depend on the callback or it would re-run every render.
  const { read, write } = useRememberedValue(storageKey);
  const [overrides, setOverrides] = useState<Record<string, number>>({});

  // Restore after mount — the first render must match the server's.
  useEffect(() => {
    const raw = read();
    if (!raw) return;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const safe: Record<string, number> = {};
        for (const [id, width] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof width === "number" && Number.isFinite(width)) safe[id] = width;
        }
        setOverrides(safe);
      }
    } catch {
      // A stale or hand-edited value — start from the defaults.
    }
  }, [read]);

  const widths = columns.map((column) => ({
    ...column,
    width: column.width == null ? null : (overrides[column.id] ?? column.width),
  }));

  /** `onPointerDown` for the handle of column `id`. */
  const startResize = useCallback(
    (id: string) => (event: ReactPointerEvent<HTMLElement>) => {
      const column = columns.find((c) => c.id === id);
      if (!column || column.width == null) return;
      event.preventDefault();
      event.stopPropagation();
      const startX = event.clientX;
      const startWidth = overrides[id] ?? column.width;
      const min = column.minWidth ?? DEFAULT_MIN_COLUMN_WIDTH;
      let next = startWidth;

      const onMove = (move: PointerEvent) => {
        next = Math.max(min, Math.round(startWidth + move.clientX - startX));
        setOverrides((prev) => (prev[id] === next ? prev : { ...prev, [id]: next }));
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        document.body.style.removeProperty("cursor");
        document.body.style.removeProperty("user-select");
        setOverrides((prev) => {
          const saved = { ...prev, [id]: next };
          write(JSON.stringify(saved));
          return saved;
        });
      };
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    },
    [columns, overrides, write],
  );

  return { widths, startResize };
}

/** `<colgroup>` sizing a `table-fixed` {@link GridTable} from {@link useGridTableColumnWidths}. */
export function GridTableColGroup({ widths }: { widths: GridTableColumnWidth[] }) {
  return (
    <colgroup>
      {widths.map((column) => (
        <col key={column.id} style={column.width == null ? undefined : { width: column.width }} />
      ))}
    </colgroup>
  );
}

/**
 * The drag handle on a resizable header cell — a 8px hit area on the cell's
 * right edge that shows a `primary` line on hover / while dragging. The host
 * `TableHead` must be `relative`.
 */
export function GridTableResizeHandle({
  onPointerDown,
  label = "Resize column",
}: {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  label?: string;
}) {
  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      onPointerDown={onPointerDown}
      onClick={(event) => event.stopPropagation()}
      className="group/resize absolute top-0 right-0 z-10 flex h-full w-2 cursor-col-resize touch-none items-stretch justify-end"
    >
      <span className="w-0.5 bg-transparent transition-colors group-hover/resize:bg-primary group-active/resize:bg-primary" />
    </span>
  );
}
