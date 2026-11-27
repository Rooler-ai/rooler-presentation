import { GeneralIssueStatus, TaskStatus } from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

export interface SelectOption {
  value: string;
  label: string;
  color: string;
}

/** Status options drive the read-only badge (dot + text). */
export const GENERAL_ISSUE_STATUS_OPTIONS: SelectOption[] = [
  { value: GeneralIssueStatus.open, label: "Open", color: "#f59e0b" },
  { value: GeneralIssueStatus.in_progress, label: "In Progress", color: "#105293" },
  { value: GeneralIssueStatus.resolved, label: "Resolved", color: "#10b981" },
  { value: GeneralIssueStatus.closed, label: "Closed", color: "#4b5563" },
];

/** Priority is a free-form string on the API; these are the well-known values. */
export const GENERAL_ISSUE_PRIORITY_OPTIONS: SelectOption[] = [
  { value: "low", label: "Low", color: "#6b7280" },
  { value: "medium", label: "Medium", color: "#f59e0b" },
  { value: "high", label: "High", color: "#dc2626" },
  { value: "urgent", label: "Urgent", color: "#7c3aed" },
];

const titleCase = (value: string) =>
  value
    .split(/[_\s]+/)
    .map((w) => (w ? capitalize(w) : w))
    .join(" ");

export const getGeneralIssueStatusLabel = (v?: string | null) =>
  GENERAL_ISSUE_STATUS_OPTIONS.find((o) => o.value === v)?.label ?? (v ? titleCase(v) : "");
export const getGeneralIssueStatusColor = (v?: string | null) =>
  GENERAL_ISSUE_STATUS_OPTIONS.find((o) => o.value === v)?.color ?? "#6b7280";

export const getGeneralIssuePriorityLabel = (v?: string | null) =>
  GENERAL_ISSUE_PRIORITY_OPTIONS.find((o) => o.value === v?.toLowerCase())?.label ??
  (v ? titleCase(v) : "");
export const getGeneralIssuePriorityColor = (v?: string | null) =>
  GENERAL_ISSUE_PRIORITY_OPTIONS.find((o) => o.value === v?.toLowerCase())?.color ?? "#6b7280";

/** Task checklist status — drives the badge in the detail Tasks table. */
export const GENERAL_ISSUE_TASK_STATUS_OPTIONS: SelectOption[] = [
  { value: TaskStatus.todo, label: "To Do", color: "#6b7280" },
  { value: TaskStatus.in_progress, label: "In Progress", color: "#105293" },
  { value: TaskStatus.done, label: "Done", color: "#10b981" },
];

export const getTaskStatusLabel = (v?: string | null) =>
  GENERAL_ISSUE_TASK_STATUS_OPTIONS.find((o) => o.value === v)?.label ?? (v ? titleCase(v) : "");
export const getTaskStatusColor = (v?: string | null) =>
  GENERAL_ISSUE_TASK_STATUS_OPTIONS.find((o) => o.value === v)?.color ?? "#6b7280";

/**
 * Task status as Kanban columns — `id` is the `TaskStatus` value persisted on
 * drop. Derived from {@link GENERAL_ISSUE_TASK_STATUS_OPTIONS} so it stays in
 * sync with the enum after regeneration.
 */
export const GENERAL_ISSUE_TASK_STATUS_COLUMNS: { id: string; label: string; color: string }[] =
  GENERAL_ISSUE_TASK_STATUS_OPTIONS.map((o) => ({ id: o.value, label: o.label, color: o.color }));
