import type { TaskAgentRunRequest } from "@/shared/api/generated/models";
import { COLUMN_AGENT_ASSISTANT } from "@/shared/schemas";

/** The org-relative full-page assistant. */
export const ASSISTANT_PATH = "/assistant";

/** The chat's open-conversation search param (`?c=`, the assistant page's own). */
const CONVERSATION_PARAM = "c";

/** What the backend asks when no message is given — shown as the field's placeholder. */
export const TASK_AGENT_DEFAULT_MESSAGE =
  "Take a look at this task and tell me what to do about it.";

/** The full-page chat opened on one conversation: `/assistant?c=<uuid>`. */
export const assistantConversationPath = (conversationUuid: string): string =>
  `${ASSISTANT_PATH}?${CONVERSATION_PARAM}=${encodeURIComponent(conversationUuid)}`;

/**
 * The `run-agent` body: the agent only when a custom one is picked (left out =
 * the Rooler assistant), the message only when there is one. `company_uuid`
 * only for an org-level card (no company of its own) and only when the page is
 * under one company — the backend reads it for that case alone and picks a
 * company of the caller's by itself otherwise.
 */
export function taskAgentRunRequest({
  agent,
  message,
  taskCompanyUuid,
  workingCompanyUuid,
}: {
  agent?: string | null;
  message?: string | null;
  taskCompanyUuid: string | null | undefined;
  workingCompanyUuid: string | null | undefined;
}): TaskAgentRunRequest {
  const request: TaskAgentRunRequest = {};
  if (agent && agent !== COLUMN_AGENT_ASSISTANT) request.agent_uuid = agent;
  const text = message?.trim();
  if (text) request.message = text;
  if (!taskCompanyUuid && workingCompanyUuid) request.company_uuid = workingCompanyUuid;
  return request;
}
