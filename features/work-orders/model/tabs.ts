import { WorkOrderStatus } from "./types";

/**
 * Work order lifecycle in one page — every tab is a filter over the one work
 * orders list, same endpoint and row shape, as on Load management and Trucks.
 *
 * The clauses go through the runtime query-config before they're sent: an
 * unsupported operator would make the endpoint ignore the clause and answer
 * with every work order, which a tab named "Overdue" would then present as
 * overdue. The table holds the request instead (see `WorkOrdersTable`).
 */
export const WORK_ORDER_TABS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "overdue", label: "Overdue" },
  { value: "line-items", label: "WO Line Items" },
] as const;

export type WorkOrderTabValue = (typeof WORK_ORDER_TABS)[number]["value"];

export const isWorkOrderTabValue = (value: string | null): value is WorkOrderTabValue =>
  WORK_ORDER_TABS.some((tab) => tab.value === value);

/** Work in flight — what "Active" counts. */
const ACTIVE_STATUSES: string[] = [WorkOrderStatus.open, WorkOrderStatus.in_progress];

/**
 * Not finished yet — what "Overdue" counts once the due date has passed.
 * Everything except `completed` and `cancelled`; a draft left past its due
 * date is late too, and `on_hold` is paused work, not closed work.
 */
const INCOMPLETE_STATUSES: string[] = [
  WorkOrderStatus.draft,
  WorkOrderStatus.open,
  WorkOrderStatus.in_progress,
  WorkOrderStatus.on_hold,
];

/** One querykit clause: `{[field]: {[op]: value}}`. */
export interface WorkOrderTabClause {
  field: string;
  op: string;
  value: unknown;
}

/**
 * The clauses a tab pins on top of the toolbar's own filters. `today` is the
 * caller's local `YYYY-MM-DD` — due dates are plain dates, so "past due" is a
 * calendar comparison, not a timestamp one.
 */
export function workOrderTabClauses(tab: WorkOrderTabValue, today: string): WorkOrderTabClause[] {
  switch (tab) {
    case "active":
      return [{ field: "status", op: "$in", value: ACTIVE_STATUSES }];
    case "overdue":
      return [
        { field: "due_date", op: "$lt", value: today },
        { field: "status", op: "$in", value: INCOMPLETE_STATUSES },
      ];
    // Line items are a different list entirely (BAC-329), not a filtered view
    // of this one — the page swaps the table instead of narrowing it.
    case "line-items":
    case "all":
    default:
      return [];
  }
}
