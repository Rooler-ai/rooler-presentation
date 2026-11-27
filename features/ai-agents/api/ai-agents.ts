/**
 * Custom chat agents — thin wrappers over the generated `/ai/agents/*` client.
 * Contract: docs/guides/ai-agents.md. Chatting with an agent goes through
 * `features/deep-agent` (`agent_uuid` on the first message), not here.
 */
import {
  aiAgentsAgentOptions,
  aiAgentsClearAgentMemories,
  aiAgentsCreateAgent,
  aiAgentsDeleteAgent,
  aiAgentsDeleteAgentMemory,
  aiAgentsGenerateAgent,
  aiAgentsGetAgent,
  aiAgentsListAgentMemories,
  aiAgentsListAgentTemplates,
  aiAgentsListAgents,
  aiAgentsUpdateAgent,
} from "@/shared/api/generated/ai-agents/ai-agents";
import type {
  AgentCreate,
  AgentTemplatesParams,
  AgentUpdate,
  AgentsListParams,
} from "../model/types";

export const aiAgentsApi = {
  /** Everything the setup form offers: models, tool areas, connectors, switches, `can_create`. */
  options: () => aiAgentsAgentOptions(),
  /** Chat and voice templates, one library — `kind` / `category` optional. */
  listTemplates: (params: AgentTemplatesParams = {}) => aiAgentsListAgentTemplates(params),
  /** A draft from a description — not saved; the form is prefilled with it. */
  generate: (description: string) => aiAgentsGenerateAgent({ description }),

  /** The person's own agents + those shared with the company (querykit page). */
  list: (params: AgentsListParams = {}) => aiAgentsListAgents(params),
  get: (uuid: string) => aiAgentsGetAgent(uuid),
  create: (data: AgentCreate) => aiAgentsCreateAgent(data),
  update: (uuid: string, data: AgentUpdate) => aiAgentsUpdateAgent(uuid, data),
  remove: (uuid: string) => aiAgentsDeleteAgent(uuid),

  /** What the agent remembers about THIS person — works even after the agent is deleted. */
  listMemories: (uuid: string) => aiAgentsListAgentMemories(uuid),
  clearMemories: (uuid: string) => aiAgentsClearAgentMemories(uuid),
  deleteMemory: (uuid: string, memoryId: string) => aiAgentsDeleteAgentMemory(uuid, memoryId),
};
