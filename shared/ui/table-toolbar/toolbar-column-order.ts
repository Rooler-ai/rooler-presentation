import type { Table as TanstackTable, RowData } from "@/shared/ui/data-grid-table";

export const buildNextFullColumnOrderAfterMenuReorder = (
  fullOrder: string[],
  menuIdSet: Set<string>,
  newMenuOrder: string[],
): string[] => {
  const result: string[] = [];
  let injected = false;
  for (const id of fullOrder) {
    if (!menuIdSet.has(id)) {
      result.push(id);
      continue;
    }
    if (!injected) {
      for (const menuId of newMenuOrder) {
        result.push(menuId);
      }
      injected = true;
    }
  }
  if (!injected && newMenuOrder.length > 0) {
    result.push(...newMenuOrder);
  }
  return result;
};

export const getHideableColumns = <TData extends RowData>(table: TanstackTable<TData>) =>
  table
    .getAllColumns()
    .filter((column) => typeof column.accessorFn !== "undefined" && column.getCanHide());

export const setAllColumnsVisible = <TData extends RowData>(
  table: TanstackTable<TData>,
  visible: boolean,
) => {
  const ids = getHideableColumns(table).map((column) => column.id);
  table.setColumnVisibility((prev) => {
    const next = { ...prev };
    ids.forEach((id) => {
      next[id] = visible;
    });
    return next;
  });
};
