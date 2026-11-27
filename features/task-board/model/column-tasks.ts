import type { ColumnSummary, TaskRead } from "@/shared/api/generated/models";

/** Cards of one column loaded per request, and per "Load more". */
export const COLUMN_PAGE_SIZE = 50;

/** One column's cards as the cache holds them: the pages loaded so far, as one list. */
export interface ColumnTasks {
  items: TaskRead[];
  /** Cards the column has under the board's scope — not just the loaded ones. */
  total: number;
  /** Pages behind `items`; a refetch reloads this many. */
  pages: number;
}

/** A card dropped between two loaded cards (see `KanbanPlacement`). */
export interface TaskPlacement {
  afterId: string | null;
  beforeId: string | null;
}

/** Same uuid twice happens when cards shift between two page requests. */
export function uniqueTasks(tasks: TaskRead[]): TaskRead[] {
  const seen = new Set<string>();
  return tasks.filter((task) => (seen.has(task.uuid) ? false : (seen.add(task.uuid), true)));
}

/**
 * The board's cached columns with one card moved — to another column or within
 * its own — the way the server will answer: out of where it was, in right
 * above `beforeId` (else right under `afterId`, else at the bottom), totals
 * following. `null` when the card is not loaded, so there is nothing to move.
 *
 * With `compare` (a board ordered by priority) the target column is put back in
 * that order after the drop — a drop keeps its place only among cards that
 * compare equal, the way the server lists them.
 */
export function moveTaskInColumns(
  columns: ReadonlyMap<string, ColumnTasks>,
  taskUuid: string,
  to: ColumnSummary,
  placement: TaskPlacement,
  compare?: (a: TaskRead, b: TaskRead) => number,
): Map<string, ColumnTasks> | null {
  let fromUuid: string | null = null;
  let task: TaskRead | null = null;
  for (const [columnUuid, column] of columns) {
    const found = column.items.find((item) => item.uuid === taskUuid);
    if (found) {
      fromUuid = columnUuid;
      task = found;
      break;
    }
  }
  if (!fromUuid || !task) return null;

  const next = new Map(columns);
  const source = columns.get(fromUuid)!;
  const crossColumn = fromUuid !== to.uuid;
  const withoutTask = source.items.filter((item) => item.uuid !== taskUuid);
  next.set(fromUuid, {
    ...source,
    items: withoutTask,
    total: crossColumn ? Math.max(0, source.total - 1) : source.total,
  });

  const target = next.get(to.uuid);
  // A target column that is not loaded yet shows the card once it loads.
  if (!target) return next;
  const items = [...target.items];
  const beforeIndex = placement.beforeId
    ? items.findIndex((item) => item.uuid === placement.beforeId)
    : -1;
  const afterIndex = placement.afterId
    ? items.findIndex((item) => item.uuid === placement.afterId)
    : -1;
  const index =
    beforeIndex !== -1 ? beforeIndex : afterIndex !== -1 ? afterIndex + 1 : items.length;
  items.splice(index, 0, { ...task, column: to });
  if (compare) items.sort(compare);
  next.set(to.uuid, {
    ...target,
    items,
    total: crossColumn ? target.total + 1 : target.total,
  });
  return next;
}

/**
 * The `/move` body's anchor for a placement: the card it must sit above, else
 * the one it must sit under, else nothing — the bottom. Never an index: the API
 * counts positions in the whole stored column, the board only sees its page.
 */
export function moveAnchor(placement: TaskPlacement) {
  if (placement.beforeId) return { before_task_uuid: placement.beforeId };
  if (placement.afterId) return { after_task_uuid: placement.afterId };
  return {};
}
