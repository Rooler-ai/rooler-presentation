import { TaskPriority, type TaskRead } from "@/shared/api/generated/models";
import { TASK_PRIORITIES } from "@/shared/ui/task-priority";

/** Urgent first, the API's `priority_rank:desc`; a card without one counts as medium. */
export function compareByPriority(a: Pick<TaskRead, "priority">, b: Pick<TaskRead, "priority">) {
  const rank = (task: Pick<TaskRead, "priority">) =>
    TASK_PRIORITIES.indexOf(task.priority ?? TaskPriority.medium);
  return rank(a) - rank(b);
}
