import type { AiAgentFormValues } from "@/shared/schemas";
import {
  ALL,
  type Agent,
  type AgentCreate,
  type AgentDraft,
  type AgentOptions,
  type AgentTemplate,
} from "../model/types";

/** Anything the form can be filled from: a saved agent, a generated draft, a template's config. */
type Source = Partial<
  Pick<
    Agent,
    | "name"
    | "description"
    | "instructions"
    | "model"
    | "reasoning_effort"
    | "verbosity"
    | "show_reasoning"
    | "tool_areas"
    | "connectors"
    | "web_search"
    | "subagents"
    | "code_execution"
    | "knowledge"
    | "memory"
    | "visibility"
  >
>;

/** The model select's "Company default" — a select cannot hold "" (sent as `null`). */
export const DEFAULT_MODEL = "__default__";

const isAll = (ids: string[] | null | undefined) => (ids ?? []).includes(ALL);
const picked = (ids: string[] | null | undefined) => (ids ?? []).filter((id) => id !== ALL);

/**
 * The form's values from a source, the gaps filled from the options' defaults. A new
 * agent starts with every area and every connected app on — the backend's own default
 * for a field left out is "none", so the form always sends both lists.
 */
export function agentToForm(
  source: Source | null | undefined,
  options?: AgentOptions,
): AiAgentFormValues {
  const defaults = options?.defaults ?? {};
  const fresh = !source;
  return {
    name: source?.name ?? "",
    description: source?.description ?? "",
    instructions: source?.instructions ?? "",
    model: source?.model ?? DEFAULT_MODEL,
    reasoning_effort: source?.reasoning_effort ?? "medium",
    verbosity: source?.verbosity ?? "balanced",
    show_reasoning: source?.show_reasoning ?? defaults.show_reasoning ?? true,
    all_areas: fresh || isAll(source?.tool_areas),
    tool_areas: picked(source?.tool_areas),
    all_connectors: fresh || isAll(source?.connectors),
    connectors: picked(source?.connectors),
    web_search: source?.web_search ?? defaults.web_search ?? false,
    subagents: source?.subagents ?? defaults.subagents ?? true,
    code_execution: source?.code_execution ?? defaults.code_execution ?? false,
    knowledge: source?.knowledge ?? defaults.knowledge ?? true,
    memory: source?.memory ?? defaults.memory ?? true,
    visibility: source?.visibility ?? "private",
  };
}

/** A chat template as a form source (its settings live in `config`). */
export function templateToSource(template: AgentTemplate): Source {
  const config = (template.config ?? {}) as Record<string, unknown>;
  const list = (value: unknown) =>
    Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : undefined;
  const flag = (value: unknown) => (typeof value === "boolean" ? value : undefined);
  const word = (value: unknown) => (typeof value === "string" ? value : undefined);
  return {
    name: template.name,
    description: template.description ?? null,
    instructions: template.instructions ?? "",
    tool_areas: list(config.tool_areas),
    connectors: list(config.connectors),
    web_search: flag(config.web_search),
    subagents: flag(config.subagents),
    code_execution: flag(config.code_execution),
    knowledge: flag(config.knowledge),
    memory: flag(config.memory),
    reasoning_effort: word(config.reasoning_effort),
    verbosity: word(config.verbosity),
  };
}

/** A generated draft as a form source. */
export const draftToSource = (draft: AgentDraft): Source => ({ ...draft });

/** The create / update body: both lists always explicit (`["*"]` for all, `[]` for none). */
export function formToPayload(values: AiAgentFormValues): AgentCreate {
  return {
    name: values.name.trim(),
    description: values.description.trim() || null,
    instructions: values.instructions,
    model: values.model === DEFAULT_MODEL ? null : values.model || null,
    reasoning_effort: values.reasoning_effort as AgentCreate["reasoning_effort"],
    verbosity: values.verbosity as AgentCreate["verbosity"],
    show_reasoning: values.show_reasoning,
    tool_areas: values.all_areas ? [ALL] : values.tool_areas,
    connectors: values.all_connectors ? [ALL] : values.connectors,
    web_search: values.web_search,
    subagents: values.subagents,
    code_execution: values.code_execution,
    knowledge: values.knowledge,
    memory: values.memory,
    visibility: values.visibility as AgentCreate["visibility"],
  };
}
