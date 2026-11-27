import { OnboardingTaskStatus, type OnboardingTaskInstanceRead } from "./types";

export type TaskAction = "complete" | "uncomplete" | "skip" | "block" | "upload" | "approve";

export const TASK_ACTION_LABEL: Record<TaskAction, string> = {
  complete: "Complete",
  uncomplete: "Uncomplete",
  skip: "Skip",
  block: "Block",
  upload: "Upload document…",
  approve: "Review document…",
};

/**
 * Actions surfaced in a task's dropdown menu. Status drives the base set
 * (complete / skip / block / uncomplete); per-task flags layer in the
 * document-related actions on top so a task only gets `upload` when its
 * template marked it as document-bearing.
 */
export function computeTaskActions(task: OnboardingTaskInstanceRead): TaskAction[] {
  const actions: TaskAction[] = [];
  const { status } = task;

  switch (status) {
    case OnboardingTaskStatus.pending:
    case OnboardingTaskStatus.in_progress:
      actions.push("complete", "skip", "block");
      if (task.requires_document_upload) actions.push("upload");
      break;
    case OnboardingTaskStatus.awaiting_approval:
      actions.push("approve");
      break;
    case OnboardingTaskStatus.blocked:
      actions.push("complete", "skip");
      break;
    case OnboardingTaskStatus.completed:
      actions.push("uncomplete");
      break;
    case OnboardingTaskStatus.skipped:
      // Terminal in our UI surface — no API to un-skip.
      break;
  }
  return actions;
}
