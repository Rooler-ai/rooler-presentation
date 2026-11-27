import type { Row, RowData } from "../table-features";

/**
 * Plain-text projection of a cell. Display/action columns (no accessor) and
 * non-primitive values render blank — the sheet mirrors columns, not custom JSX.
 */
export const getCellText = <TData extends RowData>(row: Row<TData>, columnId: string): string => {
  try {
    const value = row.getValue(columnId);
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    return "";
  } catch {
    return "";
  }
};

/**
 * One line of a grouped body: a data row, or the header of the run of rows
 * below it. Shared by the spreadsheet (a band per group) and the native grid
 * (a collapsible "Name (count)" row per group).
 */
export type GroupedEntry<TData extends RowData> =
  { kind: "group"; label: string; count: number } | { kind: "row"; row: Row<TData> };

/** Header label for rows whose group column is empty. */
export const UNGROUPED_LABEL = "—";

/**
 * Lay the rows out in groups. Without `groupByColumnId` that is the table's
 * own order, one entry per row. With it, rows are bucketed by the column's text
 * so every group is contiguous — groups ordered by label (the unnamed "—"
 * bucket last), rows keeping their relative order inside a group — and each
 * run gets a header entry above it, the way the same board is grouped by
 * dispatcher in Google Sheets. The label order is deliberate: the backend
 * lists rows most-recently-updated first, so first-seen group order made a
 * whole dispatcher's block jump to the top whenever any of its rows was
 * edited.
 */
export const buildGroupedEntries = <TData extends RowData>(
  rows: Row<TData>[],
  groupByColumnId: string | undefined,
): GroupedEntry<TData>[] => {
  if (!groupByColumnId) return rows.map((row) => ({ kind: "row", row }));

  const groups = new Map<string, Row<TData>[]>();
  for (const row of rows) {
    const label = getCellText(row, groupByColumnId).trim() || UNGROUPED_LABEL;
    const bucket = groups.get(label);
    if (bucket) bucket.push(row);
    else groups.set(label, [row]);
  }

  const ordered = [...groups.entries()].sort(([a], [b]) => {
    if (a === UNGROUPED_LABEL) return 1;
    if (b === UNGROUPED_LABEL) return -1;
    return a.localeCompare(b, undefined, { sensitivity: "base" });
  });

  const entries: GroupedEntry<TData>[] = [];
  for (const [label, bucket] of ordered) {
    entries.push({ kind: "group", label, count: bucket.length });
    for (const row of bucket) entries.push({ kind: "row", row });
  }
  return entries;
};

/** React/virtualizer key for a line — the prefix keeps headers clear of row ids. */
export const groupedEntryKey = <TData extends RowData>(entry: GroupedEntry<TData>): string =>
  entry.kind === "group" ? `group:${entry.label}` : entry.row.id;

/**
 * The lines the grid draws once some groups are folded: every header, plus the
 * rows of the groups that are NOT in `collapsed`. Headers keep their full
 * `count`, so a folded group still reads "Name (5)". Returns the input array
 * itself when nothing is folded, so memoised consumers see no change.
 */
export const dropCollapsedRows = <TData extends RowData>(
  entries: GroupedEntry<TData>[],
  collapsed: Readonly<Record<string, boolean>>,
): GroupedEntry<TData>[] => {
  if (Object.keys(collapsed).length === 0) return entries;

  let hidden = false;
  const visible: GroupedEntry<TData>[] = [];
  for (const entry of entries) {
    if (entry.kind === "group") {
      hidden = collapsed[entry.label] === true;
      visible.push(entry);
    } else if (!hidden) {
      visible.push(entry);
    }
  }
  return visible;
};
