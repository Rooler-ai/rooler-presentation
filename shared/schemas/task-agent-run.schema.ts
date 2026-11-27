import { z } from "zod";

/** `TaskAgentRunRequest.message` holds 4000 characters at most. */
export const TASK_AGENT_MESSAGE_MAX = 4000;

/**
 * "Ask the agent" on a task card (`POST /tasks/{uuid}/run-agent`): which agent
 * — `COLUMN_AGENT_ASSISTANT` (the built-in Rooler assistant, `agent_uuid`
 * left out) or a custom agent's uuid — and what to ask it. An empty message is
 * fine: the backend then asks for a look over the card.
 */
export const taskAgentRunFormSchema = z.object({
  agent: z.string().min(1, "Pick an agent"),
  message: z
    .string()
    .trim()
    .max(TASK_AGENT_MESSAGE_MAX, `Max ${TASK_AGENT_MESSAGE_MAX} characters`),
});

export type TaskAgentRunFormValues = z.infer<typeof taskAgentRunFormSchema>;
