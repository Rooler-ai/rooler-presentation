/**
 * Due, due soon, overdue — computed by the backend for every task with a due
 * date (`due_bucket` + `due_label`, the type's `due_soon_days` window). The
 * board never works it out from the date itself any more.
 */
import type { TaskRead } from "@/shared/api/generated/models";

export type DueBucket = "none" | "due" | "due_soon" | "overdue";

/** How loud a due date is. */
export type DueTone = "overdue" | "soon" | "calm";

/** `due_bucket` → its tone; `null` for `none` (no due date, or the task is done). */
export function dueTone(bucket: string | null | undefined): DueTone | null {
  switch (bucket) {
    case "overdue":
      return "overdue";
    case "due_soon":
      return "soon";
    case "due":
      return "calm";
    default:
      return null;
  }
}

/** The task's due state as the badge draws it, or `null` when there is nothing to say. */
export interface TaskDue {
  tone: DueTone;
  /** "2 days overdue", "Due in 3 days" — the backend's own words. */
  label: string;
}

export function taskDue(task: Pick<TaskRead, "due_bucket" | "due_label">): TaskDue | null {
  const tone = dueTone(task.due_bucket);
  const label = task.due_label?.trim();
  return tone && label ? { tone, label } : null;
}
