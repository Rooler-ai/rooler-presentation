import type { DeepAgentModelsRead } from "@/features/deep-agent";

/** The models a person may pick: `allowed`, else the one `default`; nothing until the list is in. */
export function modelOptions(data: DeepAgentModelsRead | undefined): string[] {
  if (!data) return [];
  return data.allowed.length ? data.allowed : data.default ? [data.default] : [];
}

/**
 * Whether the composer draws the model pill at all: only when there is something to
 * choose. With one model (today's case) the pill is not drawn and every thread runs
 * on the backend's `default`; it comes back by itself once a second model is allowed.
 */
export function hasModelChoice(data: DeepAgentModelsRead | undefined): boolean {
  return modelOptions(data).length > 1;
}
