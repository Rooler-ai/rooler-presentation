import { IssueStatusEnum } from "./types";

/**
 * Lifecycle status as board columns / list groups (shared by the Kanban and the
 * Archived list). `id` is the `IssueStatus` value persisted on drop.
 */
export const ISSUE_STATUS_COLUMNS: { id: string; label: string; color: string }[] = [
  { id: IssueStatusEnum.open, label: "Open", color: "#2563eb" },
  { id: IssueStatusEnum.in_progress, label: "In Progress", color: "#d97706" },
  { id: IssueStatusEnum.resolved, label: "Resolved", color: "#059669" },
  { id: IssueStatusEnum.closed, label: "Closed", color: "#64748b" },
];
