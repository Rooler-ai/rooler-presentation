/**
 * HR › Candidates' tabs (`?tab=`): every candidate (the table and the kanban,
 * the default) and Archived — archived cases only, a table with Re-engage,
 * Restore, Snooze and Don't resurface per row.
 */
export const CANDIDATES_TAB_PARAM = "tab";

export const CANDIDATES_TABS = [
  { value: "all", label: "All" },
  { value: "archived", label: "Archived" },
] as const;

export type CandidatesTab = (typeof CANDIDATES_TABS)[number]["value"];

export const isCandidatesTab = (value: string | null | undefined): value is CandidatesTab =>
  CANDIDATES_TABS.some((tab) => tab.value === value);

/**
 * The Archived tab's `filters` rule (`archived_at` is a filterable quick
 * filter of `GET /hr/candidates`, organization-wide — so the tab works under
 * several companies, unlike `/hr/hiring-cases?status=archived`, which needs
 * one). Merged under the toolbar's own rules.
 */
export const ARCHIVED_TAB_FILTER = JSON.stringify({ archived_at: { $isnotnull: true } });

/** The Archived tab sorts newest archive first unless the viewer picked a sort. */
export const ARCHIVED_DEFAULT_SORT = "archived_at:desc";
