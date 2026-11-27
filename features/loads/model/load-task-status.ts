/** `LoadTaskRead.status` values, in board order — one Kanban column each. */
export const LOAD_TASK_STATUSES = [
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "done", label: "Done" },
] as const;

export type LoadTaskStatus = (typeof LOAD_TASK_STATUSES)[number]["id"];

/** The column a task sits in. A status the API adds later lands in To Do rather than vanishing. */
export const loadTaskColumn = (status: string): LoadTaskStatus =>
  LOAD_TASK_STATUSES.find((s) => s.id === status)?.id ?? "todo";
