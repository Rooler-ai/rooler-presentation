import * as React from "react";
import type { ReactNode } from "react";
import { flexRender } from "@tanstack/react-table";
import type {
  Column,
  HeaderContext,
  HeaderGroup,
  Header as TanstackHeader,
  Table,
  RowData,
} from "@/shared/ui/data-grid-table";

import { cn } from "@/shared/lib/cn";

const menuColumnLabelBase = cn(
  "min-w-0 max-w-full text-left text-sm font-normal leading-snug text-foreground",
);

const menuColumnLabelFromHeaderShell = cn(
  menuColumnLabelBase,
  "[&_img]:hidden [&_svg]:hidden",
  "[&_span]:inline-flex [&_span]:min-w-0 [&_span]:max-w-full [&_span]:items-center [&_span]:gap-0 [&_span]:p-0 [&_span]:text-sm [&_span]:font-normal [&_span]:leading-snug [&_span]:text-foreground",
);

const humanizeColumnId = (id: string): string => {
  if (id === "select") return "Selection";
  const spaced = id
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
  return spaced
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
};

const findHeaderForColumn = <TData extends RowData>(
  table: Table<TData>,
  columnId: string,
): TanstackHeader<TData, unknown> | undefined => {
  for (const group of table.getHeaderGroups()) {
    const found = group.headers.find((h) => h.column.id === columnId);
    if (found) return found;
  }
  return undefined;
};

const buildFallbackHeaderContext = <TData extends RowData, TValue>(
  table: Table<TData>,
  column: Column<TData, TValue>,
): HeaderContext<TData, TValue> => {
  const headerStub = {} as TanstackHeader<TData, TValue>;
  const ctx: HeaderContext<TData, TValue> = {
    table,
    column,
    header: headerStub,
  };
  Object.assign(headerStub, {
    id: `${column.id}_menu-fallback`,
    column,
    colSpan: 1,
    rowSpan: 1,
    depth: 0,
    index: 0,
    isPlaceholder: false,
    subHeaders: [] as TanstackHeader<TData, TValue>[],
    getLeafHeaders: (): TanstackHeader<TData, unknown>[] => [],
    headerGroup: {} as HeaderGroup<TData>,
    getContext: () => ctx,
  });
  return ctx;
};

export const renderTableColumnHeaderForMenu = <TData extends RowData, TValue>(
  table: Table<TData> | undefined,
  column: Column<TData, TValue>,
): ReactNode => {
  const raw = column.columnDef.header;
  // A `flush` header draws its own inner grid (e.g. a row of day labels) —
  // no label for a menu row; the column goes by its id there.
  if (raw === undefined || raw === null || column.columnDef.meta?.flush) {
    return <span className={menuColumnLabelBase}>{humanizeColumnId(column.id)}</span>;
  }
  if (typeof raw === "string") {
    return <span className={menuColumnLabelBase}>{raw}</span>;
  }
  if (!table) {
    return <span className={menuColumnLabelBase}>{humanizeColumnId(column.id)}</span>;
  }

  const header = findHeaderForColumn(table, column.id);
  const headerContext = header ? header.getContext() : buildFallbackHeaderContext(table, column);

  const rendered = flexRender(raw, headerContext as HeaderContext<TData, TValue>);
  if (typeof rendered === "string" || typeof rendered === "number") {
    return <span className={menuColumnLabelBase}>{rendered}</span>;
  }

  return <span className={menuColumnLabelFromHeaderShell}>{rendered}</span>;
};
