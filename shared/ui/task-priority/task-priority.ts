import { TaskPriority } from "@/shared/api/generated/models";

/**
 * The four task priorities — the company task board and a load's tasks share
 * the vocabulary (`TaskPriority` and `LoadTaskPriority` carry the same
 * values), so one list, one label set and one colour per value live here.
 */

/** Highest first — the order of every priority picker. */
export const TASK_PRIORITIES = [
  TaskPriority.urgent,
  TaskPriority.high,
  TaskPriority.medium,
  TaskPriority.low,
] as const;

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
};

/** The flag's colour; `medium` (the default) is the neutral one. */
export const TASK_PRIORITY_CLASS: Record<TaskPriority, string> = {
  urgent: "text-accent-red",
  high: "text-accent-orange",
  medium: "text-label-secondary",
  low: "text-label-tertiary",
};
