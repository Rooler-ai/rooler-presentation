import { z } from "zod";

/**
 * A custom chat agent's setup form (`POST` / `PATCH /ai/agents`). The "all" switches
 * stand for the backend's `["*"]`: on — every area / every connected app; off — only
 * the ones picked (none picked = none, the backend's `[]`). `model` holds a sentinel
 * for the company default (`null`) — see `DEFAULT_MODEL` in `features/ai-agents`.
 */
export const aiAgentFormSchema = z.object({
  name: z.string().trim().min(1, "Give the agent a name").max(120),
  description: z.string().max(500),
  instructions: z.string().max(20_000, "Instructions are at most 20,000 characters"),
  model: z.string(),
  reasoning_effort: z.string(),
  verbosity: z.string(),
  show_reasoning: z.boolean(),
  all_areas: z.boolean(),
  tool_areas: z.array(z.string()),
  all_connectors: z.boolean(),
  connectors: z.array(z.string()),
  web_search: z.boolean(),
  subagents: z.boolean(),
  code_execution: z.boolean(),
  knowledge: z.boolean(),
  memory: z.boolean(),
  visibility: z.string(),
});

export type AiAgentFormValues = z.infer<typeof aiAgentFormSchema>;
