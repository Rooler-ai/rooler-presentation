import type { ColumnDef, RowData } from "./table-features";

/**
 * Pure column-state helpers for `useDataGridTableState`: row-id resolution,
 * pin-aware column ordering and width resolution. Extracted so they can be
 * unit-tested without mounting the hook.
 */

export const SELECT_COL_WIDTH = 50;

export const defaultGetRowId = <TData extends RowData>(row: TData, index: number): string => {
  if (row && typeof row === "object") {
    const r = row as Record<string, unknown>;
    if (typeof r.id === "string" && r.id.length > 0) return r.id;
    if (typeof r.uuid === "string" && r.uuid.length > 0) return r.uuid;
  }
  return String(index);
};

export const isPinnedRightByDefault = <TData extends RowData, TValue>(
  columnDef: ColumnDef<TData, TValue>,
): boolean => columnDef.meta?.pinRight === true;

export const resolveColumnDefWidth = <TData extends RowData, TValue>(
  id: string,
  defs: ColumnDef<TData, TValue>[],
): number => {
  const def = defs.find((c) => c.id === id);
  if (def == null) return 72;
  const s = def.size ?? def.minSize ?? 72;
  return typeof s === "number" ? s : 72;
};

/**
 * A stored column order predates any column added to the table since, and
 * TanStack appends unlisted columns after everything — after the pinned-right
 * rail too. Put each new column where the defaults put it instead: right
 * before the first column that follows it in `defaults` and is in `stored`
 * (the end when none does). Returns `stored` itself when nothing is missing.
 */
export const insertMissingColumnIds = (stored: string[], defaults: string[]): string[] => {
  const present = new Set(stored);
  if (defaults.every((id) => present.has(id))) return stored;
  const order = [...stored];
  defaults.forEach((id, index) => {
    if (present.has(id)) return;
    const next = defaults.slice(index + 1).find((later) => present.has(later));
    order.splice(next === undefined ? order.length : order.indexOf(next), 0, id);
    present.add(id);
  });
  return order;
};

export const normalizePinnedColumnOrder = (
  order: string[],
  pinnedLeft: string[],
  hasSelect: boolean,
): string[] => {
  const pinSet = new Set(pinnedLeft);
  const hasSelectInOrder = hasSelect && order.includes("select");
  const body = hasSelectInOrder ? order.filter((id) => id !== "select") : [...order];
  const pinnedOrdered = pinnedLeft.filter((id) => body.includes(id));
  const rest = body.filter((id) => !pinSet.has(id));
  if (hasSelectInOrder) return ["select", ...pinnedOrdered, ...rest];
  return [...pinnedOrdered, ...rest];
};

export const orderUnpinnedIdsByMemorized = (
  restIds: string[],
  memory: string[] | undefined,
  defaultBody: string[],
): string[] => {
  if (!memory?.length) {
    const rank = (id: string) => {
      const i = defaultBody.indexOf(id);
      return i === -1 ? 99999 : i;
    };
    return [...restIds].sort((a, b) => rank(a) - rank(b));
  }
  const inMem = new Set(memory);
  const fromMem = memory.filter((id) => restIds.includes(id));
  const missing = restIds.filter((id) => !inMem.has(id));
  const missRank = (id: string) => {
    const i = defaultBody.indexOf(id);
    return i === -1 ? 99999 : i;
  };
  return [...fromMem, ...[...missing].sort((a, b) => missRank(a) - missRank(b))];
};
