/**
 * The company task board (`/task-board`, `/tasks` — BAC-425): thin names over the
 * generated client. No UI, no toasts, no state.
 */
import { customInstance } from "@/shared/api/custom-instance";
import {
  aiAgentsAgentOptions,
  aiAgentsListAgents,
} from "@/shared/api/generated/ai-agents/ai-agents";
import { departmentsListCompanyMemberDirectory } from "@/shared/api/generated/departments/departments";
import { notesCreateNote } from "@/shared/api/generated/notes/notes";
import { companySelection, scopeHeader } from "@/shared/tenancy";
import {
  taskBoardArchiveTask,
  taskBoardCreateTask,
  taskBoardCreateTaskColumn,
  taskBoardDeleteTask,
  taskBoardApproveTaskProposal,
  taskBoardDeleteTaskColumn,
  taskBoardGetBoard,
  taskBoardGetTask,
  taskBoardListTaskLabels,
  taskBoardListTaskSubtasks,
  taskBoardListTasks,
  taskBoardListTaskTypes,
  taskBoardMoveTask,
  taskBoardPromoteTask,
  taskBoardRejectTaskProposal,
  taskBoardReorderTaskColumns,
  taskBoardRunAgentOnTask,
  taskBoardTaskTimeline,
  taskBoardTasksCounts,
  taskBoardTasksQueryConfig,
  taskBoardTransitionTask,
  taskBoardUnarchiveTask,
  taskBoardUpdateTask,
  taskBoardUpdateTaskColumn,
  taskBoardUpdateTaskSubtask,
} from "@/shared/api/generated/task-board/task-board";

/** The Notes owner type a task's comments hang off. */
export const TASK_NOTES_OWNER_TYPE = "tasks";

/** A card holds 20 assignees at most — one directory page answers for all of them. */
const MAX_ASSIGNEES = 20;

/**
 * Which of `userUuids` can reach `companyUuid`: the member directory read under
 * that one company's scope header lists only the people with access to it (the
 * same read the company-scoped assignee picker uses — no `member:read` needed).
 */
async function usersWithCompanyAccess(
  companyUuid: string,
  userUuids: readonly string[],
): Promise<Set<string>> {
  if (userUuids.length === 0) return new Set();
  const page = await departmentsListCompanyMemberDirectory(
    {
      filters: JSON.stringify({ "user.uuid": { $in: userUuids } }),
      page: 1,
      limit: MAX_ASSIGNEES,
    },
    { headers: scopeHeader(companySelection([companyUuid])) },
  );
  return new Set((page.items ?? []).map((member) => member.uuid.toLowerCase()));
}

/**
 * A typed task's `call_action` next step: the record's own endpoint, named by the
 * step (`method` + `path`, e.g. `POST /api/v1/safety/inspections/{uuid}/certify`),
 * through the same axios instance as every generated call — tokens, the
 * `X-Company-IDs` header and the error normalisation included. `body` holds the
 * step's `requires` fields; a GET / DELETE sends none.
 */
function callTaskAction(method: string, path: string, body: Record<string, unknown>) {
  const verb = method.toUpperCase();
  const sendsBody = verb !== "GET" && verb !== "DELETE";
  return customInstance<unknown>({
    url: path,
    method: verb,
    ...(sendsBody ? { headers: { "Content-Type": "application/json" }, data: body } : {}),
  });
}

export const taskBoardApi = {
  getBoard: taskBoardGetBoard,
  listTasks: taskBoardListTasks,
  queryConfig: taskBoardTasksQueryConfig,
  listLabels: taskBoardListTaskLabels,
  getTask: taskBoardGetTask,
  createTask: taskBoardCreateTask,
  updateTask: taskBoardUpdateTask,
  moveTask: taskBoardMoveTask,
  /** Every task type's states, transitions and due-soon window (`GET /tasks/types`). */
  listTaskTypes: taskBoardListTaskTypes,
  /** Run one named transition — a move's 422 completed, or a "Dismiss" button. */
  transitionTask: taskBoardTransitionTask,
  /** Start an agent on one card now — a new chat seeded with the card (`POST /tasks/{uuid}/run-agent`). */
  runAgent: taskBoardRunAgentOnTask,
  approveProposal: taskBoardApproveTaskProposal,
  rejectProposal: taskBoardRejectTaskProposal,
  callTaskAction,
  /** Send a card to a department (`POST /tasks/{uuid}/promote`) — restarts its escalation clock. */
  promoteTask: taskBoardPromoteTask,
  archiveTask: taskBoardArchiveTask,
  unarchiveTask: taskBoardUnarchiveTask,
  deleteTask: taskBoardDeleteTask,
  getTimeline: taskBoardTaskTimeline,
  /** A card's checklist, in order (`GET /tasks/{uuid}/subtasks`). */
  listSubtasks: taskBoardListTaskSubtasks,
  /** Tick / un-tick a checklist item (`PATCH …/subtasks/{uuid}` with `done`). */
  updateSubtask: taskBoardUpdateTaskSubtask,
  usersWithCompanyAccess,
  addComment: (taskUuid: string, content: string) =>
    notesCreateNote({ owner_type: TASK_NOTES_OWNER_TYPE, owner_uuid: taskUuid, content }),
  createColumn: taskBoardCreateTaskColumn,
  updateColumn: taskBoardUpdateTaskColumn,
  reorderColumns: taskBoardReorderTaskColumns,
  deleteColumn: taskBoardDeleteTaskColumn,
  /** Card counts grouped by one field (`due_bucket`, `state`…) under the list's filters. */
  counts: taskBoardTasksCounts,
  /** The custom agents the caller can see (one page — a column picks one of them). */
  listAgents: () => aiAgentsListAgents({ limit: 200 }),
  /** The agent setup's options — its `areas` are the tool areas a column agent may use. */
  agentOptions: aiAgentsAgentOptions,
};
