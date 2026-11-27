import type { ElementType, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/** One cell of an {@link InfoGrid}. `span: "full"` takes the whole row. */
export interface InfoGridItem {
  label: string;
  /** Nullish / empty values render as the `---` placeholder. */
  value?: ReactNode;
  span?: "half" | "full";
}

/**
 * Normal items fill rows `columns` wide; a `full` item flushes whatever row is
 * being built (rendered short) and takes a row of its own.
 */
const chunkInfoGridRows = (items: InfoGridItem[], columns: number): InfoGridItem[][] => {
  const rows: InfoGridItem[][] = [];
  let pending: InfoGridItem[] = [];

  for (const item of items) {
    if (item.span === "full") {
      if (pending.length) rows.push(pending);
      pending = [];
      rows.push([item]);
      continue;
    }
    pending.push(item);
    if (pending.length === columns) {
      rows.push(pending);
      pending = [];
    }
  }
  if (pending.length) rows.push(pending);
  return rows;
};

const isEmptyValue = (value: ReactNode) => value === null || value === undefined || value === "";

/** The rows of an {@link InfoGrid} — shared with {@link InfoGridPanel}. */
function InfoGridRows({ items, columns }: { items: InfoGridItem[]; columns: number }) {
  return chunkInfoGridRows(items, columns).map((row) => (
    <div key={row.map((item) => item.label).join("|")} className="flex divide-x divide-line">
      {/* Label+value pin to the cell top — rows stretched by a taller
          sibling must not float their content to the middle. */}
      {row.map((item) => (
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-3 py-2" key={item.label}>
          <span className="text-sm/5 font-medium text-label-tertiary">{item.label}</span>
          <span className="truncate text-sm/5 font-semibold text-label">
            {isEmptyValue(item.value) ? "---" : item.value}
          </span>
        </div>
      ))}
    </div>
  ));
}

/**
 * Bordered mini key-value grid (Figma 1389:104338): rows of one or two cells,
 * each a tertiary label over a semibold value. The read-only counterpart of
 * `PropertyField` stacks — use it for the "Operation equipment / Contract /
 * Card info"-style blocks on detail pages.
 */
export function InfoGrid({
  items,
  columns = 2,
  className,
}: {
  items: InfoGridItem[];
  /** Cells per row (Figma varies it per card). `span: "full"` still takes a whole row. */
  columns?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "w-full divide-y divide-line overflow-hidden rounded-2xl border border-line",
        className,
      )}
    >
      <InfoGridRows items={items} columns={columns} />
    </div>
  );
}

/**
 * An {@link InfoGrid} whose title sits inside the frame, on a grey strip —
 * 20px icon, 16px title, optional action on the right (Figma 2920:74792, the
 * load Invoice tab cards). Pad it from the outside; it has no card
 * background of its own.
 */
export function InfoGridPanel({
  icon: Icon,
  title,
  items,
  columns = 2,
  headerAction,
  className,
}: {
  icon: ElementType;
  title: string;
  items: InfoGridItem[];
  columns?: number;
  /** Trailing control on the grey strip, pinned right. */
  headerAction?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col divide-y divide-line overflow-hidden rounded-xl border border-line",
        className,
      )}
    >
      {/* 46px strip; a 36px action still fits without growing it. */}
      <div className="flex min-h-[46px] items-center gap-2 bg-surface-card px-3 py-1">
        <Icon className="size-5 shrink-0 text-label" aria-hidden="true" />
        <h3 className="truncate text-base/[22px] font-semibold text-label">{title}</h3>
        {headerAction ? <div className="ml-auto shrink-0">{headerAction}</div> : null}
      </div>
      <InfoGridRows items={items} columns={columns} />
    </div>
  );
}

/**
 * White detail-page card wrapping an {@link InfoGrid} under a round-icon
 * header. Pass `children` after the grid for card-specific extras (footers,
 * actions), or `headerAction` for one that belongs beside the title.
 */
export function InfoGridCard({
  icon: Icon,
  title,
  items,
  columns,
  className,
  headerAction,
  children,
}: {
  icon: ElementType;
  title: string;
  items: InfoGridItem[];
  /** Forwarded to {@link InfoGrid} — cells per row, 2 unless the design says otherwise. */
  columns?: number;
  className?: string;
  /** Trailing control on the header row (e.g. "View in PDF"), pinned right. */
  headerAction?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={cn("flex flex-col gap-3 bg-surface px-4 py-3", className)}>
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-surface-tertiary">
          <Icon className="size-5 text-label" />
        </span>
        <h3 className="text-lg/6 font-semibold text-label">{title}</h3>
        {headerAction ? <div className="ml-auto shrink-0">{headerAction}</div> : null}
      </div>
      {/* Stretches to the card bottom so cards in one row keep equal frames. */}
      <InfoGrid items={items} columns={columns} className="min-h-0 flex-1" />
      {children}
    </section>
  );
}
