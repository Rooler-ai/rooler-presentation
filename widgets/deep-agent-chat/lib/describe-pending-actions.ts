/**
 * What the approval card shows for `ai.action.pending`'s `actions` — untyped on the
 * wire (`unknown`): one action or a list of them, each looking like
 * `{tool | name | tool_name, args | input | arguments, description?}`. Anything
 * else still renders: a generic name and the raw payload as the parameters.
 */
export interface PendingActionsView {
  name: string;
  /** Every action's tool name, in order — what `allow_options` is keyed by. */
  tools: string[];
  params: unknown;
  description: string;
}

export const PENDING_ACTION_FALLBACK_NAME = "Tool call";
export const PENDING_ACTION_FALLBACK_DESCRIPTION = "This tool runs only after you accept it.";

/**
 * The agent framework's own text for every paused call ("Tool execution requires approval
 * Tool: send_email Args: {…}") — it only repeats the parameters, so it is not shown.
 */
const GENERIC_DESCRIPTION = /^tool execution requires approval/i;

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const toolName = (action: Record<string, unknown> | null) =>
  [action?.tool, action?.name, action?.tool_name].find(
    (candidate): candidate is string => typeof candidate === "string" && candidate !== "",
  );

export function describePendingActions(actions: unknown): PendingActionsView {
  const list = Array.isArray(actions) ? actions : [actions];
  const first = asRecord(list[0]);
  const name = toolName(first);
  const args = first?.args ?? first?.input ?? first?.arguments;
  const description = first?.description;
  return {
    name: name ?? PENDING_ACTION_FALLBACK_NAME,
    tools: list
      .map((action) => toolName(asRecord(action)))
      .filter((tool): tool is string => tool !== undefined),
    // Several actions at once: show them all rather than the first one's arguments.
    params: list.length > 1 ? actions : (args ?? actions),
    description:
      typeof description === "string" &&
      description.trim() &&
      !GENERIC_DESCRIPTION.test(description.trim())
        ? description
        : PENDING_ACTION_FALLBACK_DESCRIPTION,
  };
}
