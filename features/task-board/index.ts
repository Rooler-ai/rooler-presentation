/**
 * Task board feature — public API. The company's central Kanban (BAC-425):
 * `/{org}/task-board`.
 * Import from `@/features/task-board` only; avoid deep imports. The priority
 * vocabulary (`PriorityFlag`, `TASK_PRIORITIES`, …) and `formatTaskDateTime`
 * live in `@/shared/ui` / `@/shared/lib/format` — the load page's tasks share them.
 */
export {
  DueBucketBadge,
  RecordTaskBoard,
  TaskBoard,
  TaskNextSteps,
  TaskProposals,
  TaskStateChip,
  TaskTransitionDialog,
  type DueBucketBadgeProps,
  type RecordTaskBoardProps,
  type TaskNextStepsProps,
  type TaskProposalsProps,
  type TaskStateChipProps,
  type TaskTransitionDialogProps,
} from "./ui";
/** Typed tasks (`/tasks/types`): the registry read and its helpers, for module pages' task lists. */
export { useTaskTypes } from "./hooks";
export {
  closingTransitionsFrom,
  isTypedTask,
  stateColor,
  stateSpec,
  taskDue,
  taskRecordPath,
  transitionInto,
  transitionsFrom,
  type TaskTypes,
} from "./model";
export { taskBoardApi, taskBoardKeys } from "./api";
