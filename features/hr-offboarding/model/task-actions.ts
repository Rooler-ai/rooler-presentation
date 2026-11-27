import { OffboardingTaskStatus, type OffboardingTaskInstanceRead } from "./types";

export type TaskAction =
  "complete" | "uncomplete" | "skip" | "block" | "upload" | "approve" | "schedule";

export const TASK_ACTION_LABEL: Record<TaskAction, string> = {
  complete: "Complete",
  uncomplete: "Uncomplete",
  skip: "Skip",
  block: "Block",
  upload: "Upload document…",
  approve: "Review document…",
  schedule: "Schedule appointment…",
};

/**
 * Actions surfaced in a task's dropdown menu. Status drives the base set
 * (complete / skip / block / uncomplete); per-task flags layer in the
 * document- and appointment-related actions on top.
 *
 * `schedule` is offered on every open task, not just `requires_scheduling`
 * ones — the API accepts it either way; the flag only gates completion.
 */
export function computeTaskActions(task: OffboardingTaskInstanceRead): TaskAction[] {
  const actions: TaskAction[] = [];
  const { status } = task;

  switch (status) {
    case OffboardingTaskStatus.pending:
    case OffboardingTaskStatus.in_progress:
      actions.push("complete", "skip", "block");
      if (task.requires_document_upload) actions.push("upload");
      actions.push("schedule");
      break;
    case OffboardingTaskStatus.awaiting_approval:
      actions.push("approve");
      break;
    case OffboardingTaskStatus.blocked:
      actions.push("complete", "skip", "schedule");
      break;
    case OffboardingTaskStatus.completed:
      actions.push("uncomplete");
      break;
    case OffboardingTaskStatus.skipped:
      // Terminal in our UI surface — no API to un-skip.
      break;
  }
  return actions;
}

/**
 * The backend rejects completion of a `requires_scheduling` task that has no
 * appointment yet (400). We know both fields up front, so block the action
 * instead of surfacing the error after the fact.
 */
export function isBlockedOnScheduling(task: OffboardingTaskInstanceRead): boolean {
  return task.requires_scheduling && !task.scheduled_at;
}
