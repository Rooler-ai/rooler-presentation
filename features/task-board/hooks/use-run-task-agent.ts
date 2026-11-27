"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { TaskRead } from "@/shared/api/generated/models";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import { assistantConversationPath, taskAgentRunRequest } from "../model/agent-run";

export interface RunTaskAgentVariables {
  task: Pick<TaskRead, "uuid" | "company">;
  /** `COLUMN_AGENT_ASSISTANT` / omitted = the Rooler assistant, else a custom agent's uuid. */
  agent?: string | null;
  message?: string | null;
}

/**
 * Hand one card to an agent now (`POST /tasks/{uuid}/run-agent`): the backend
 * opens a new chat seeded with the card and starts the turn; the full-page
 * chat then opens on that conversation (`/assistant?c=`), where the answer
 * streams in and the talk goes on like any chat. A failure is a toast — the
 * backend's text when it has one (another company's agent, no AI chat).
 */
export function useRunTaskAgent() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const router = useScopedRouter();
  const workingCompanyUuid = useSingleCompanyId();

  return useMutation({
    mutationKey: ["task-board", "task", "run-agent"],
    mutationFn: ({ task, agent, message }: RunTaskAgentVariables) =>
      taskBoardApi.runAgent(
        task.uuid,
        taskAgentRunRequest({
          agent,
          message,
          taskCompanyUuid: task.company?.uuid,
          workingCompanyUuid,
        }),
      ),
    onSuccess: (run, { task }) => {
      // The run may write to the card's timeline; read it again next time it shows.
      void queryClient.invalidateQueries({ queryKey: taskBoardKeys.timeline(scopeKey, task.uuid) });
      router.push(assistantConversationPath(run.conversation_uuid));
    },
    onError: (error) => showApiErrorToast(error, "Could not start the agent."),
  });
}
