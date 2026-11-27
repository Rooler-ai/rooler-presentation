import type { FilterRule } from "@/shared/ui/query-filters";

/**
 * Top-level issue sets (the left dropdown). These are mutually-exclusive sets,
 * NOT statuses — status is an orthogonal axis shown as the table column / Kanban
 * column. So this dropdown only toggles the `is_archived` flag (+ the inert
 * Scheduled set), and the Table/Kanban toggle decides how each set is displayed.
 */
export const ISSUE_TABS = ["current", "archived"] as const;
export type IssueTab = (typeof ISSUE_TABS)[number];

export const ISSUE_TAB_LABELS: Record<IssueTab, string> = {
  current: "Current tasks",
  archived: "Archived",
};

export function isIssueTab(value: string | null): value is IssueTab {
  return value != null && (ISSUE_TABS as readonly string[]).includes(value);
}

/**
 * The active set expressed as preset filter rules. Prepended to the user's filter
 * rules and serialized through the shared `rulesToFiltersParam(rules, queryConfig)`
 * — same canonical path (and query-config type coercion) as every other list, and
 * the SAME rules drive both Table and Kanban (status is just the visual grouping).
 */
export function tabFilterRules(tab: IssueTab): FilterRule[] {
  switch (tab) {
    case "current":
      return [{ id: "tab-archived", field: "is_archived", op: "$eq", value: "false" }];
    case "archived":
      return [{ id: "tab-archived", field: "is_archived", op: "$eq", value: "true" }];
  }
}
