/**
 * Custom chat agents — public API. Import from `@/features/ai-agents` only.
 * Contract: docs/guides/ai-agents.md.
 */
export * from "./hooks";
export { aiAgentsApi, aiAgentsKeys } from "./api";
export { ALL } from "./model";
export { DEFAULT_MODEL, agentToForm, draftToSource, formToPayload, templateToSource } from "./lib";
export type {
  Agent,
  AgentConnectorOption,
  AgentCreate,
  AgentDraft,
  AgentMemory,
  AgentOptions,
  AgentTemplate,
  AgentUpdate,
} from "./model";
