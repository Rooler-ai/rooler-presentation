import type { LoadTaskTotals } from "@/shared/api/generated/models";

import { LOAD_TASK_STATUSES } from "./load-task-status";

/** The "My tasks" queue's ask: the caller's tasks, across every load of the selection. */
export const MY_LOAD_TASKS_ASSIGNEE = "me";

export interface MyLoadTaskTotalCell {
  label: string;
  value: number;
}

/**
 * The counts strip over the queue — one cell per status in board order, then
 * the total. From `GET /load-tasks/totals` (the whole filtered set), never a
 * tally of the loaded page.
 */
export const myLoadTaskTotalCells = (totals: LoadTaskTotals): MyLoadTaskTotalCell[] => [
  ...LOAD_TASK_STATUSES.map((status) => ({ label: status.label, value: totals[status.id] ?? 0 })),
  { label: "Total", value: totals.total ?? 0 },
];

/** The load's name in a row: its number, else the internal id, else a short uuid. */
export const loadTaskLoadLabel = (load: {
  uuid: string;
  load_number?: string | null;
  internal_id?: string | null;
}): string => load.load_number?.trim() || load.internal_id?.trim() || load.uuid.slice(0, 8);
