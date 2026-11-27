/**
 * Custom agents — the generated DTOs under the feature's own names (the one seam
 * that touches `generated/`).
 */
import type {
  AgentMemoriesRead,
  AgentMemoryRead,
  AIAgentConnectorOption,
  AIAgentCreate,
  AIAgentDraft,
  AIAgentOptions,
  AIAgentRead,
  AIAgentTemplateRead,
  AIAgentUpdate,
  AiAgentsListAgentsParams,
  AiAgentsListAgentTemplatesParams,
} from "@/shared/api/generated/models";

export type Agent = AIAgentRead;
export type AgentCreate = AIAgentCreate;
export type AgentUpdate = AIAgentUpdate;
export type AgentDraft = AIAgentDraft;
export type AgentOptions = AIAgentOptions;
export type AgentConnectorOption = AIAgentConnectorOption;
export type AgentTemplate = AIAgentTemplateRead;
export type AgentMemories = AgentMemoriesRead;
export type AgentMemory = AgentMemoryRead;
export type AgentsListParams = AiAgentsListAgentsParams;
export type AgentTemplatesParams = AiAgentsListAgentTemplatesParams;

/** `tool_areas` / `connectors` value meaning "every one" (`[]` = none). */
export const ALL = "*";
