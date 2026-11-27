import type { DeepAgentRunArtifact } from "../model/types";

/**
 * The backend's generic UI-rendering tool. Its JSX never lands in
 * `message.content`/`ai.token` text — that channel stays the model's prose
 * (which typically accompanies a `render_ui` call, not replaces it).
 * Intercept wherever tool calls/results are rendered and key off this name
 * instead of the generic collapsed Tool/ToolOutput accordion.
 *
 * Where the JSX actually lives differs live vs. persisted:
 * - Live (`ai.tool_call`): `args` is NEVER populated — that event fires the
 *   instant the model starts the call, before args finish streaming, purely
 *   for "agent is doing something" feedback. The JSX only shows up on
 *   `ai.tool_result.content` once the call finishes.
 * - Persisted (`DeepMessageRead.tool_calls[].args`): the OPPOSITE — `args`
 *   holds the full `{jsx, title}` dict (read from the graph's final
 *   assembled state, not the streaming chunks), so history reads it straight
 *   off the call rather than the paired tool-role echo message.
 */
export const RENDER_UI_TOOL_NAME = "render_ui";

interface RenderUiPayload {
  jsx?: unknown;
  title?: unknown;
}

function toOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** `content`/`args` can arrive as a real object (persisted `args`) or a JSON string (live `tool_result.content`) — normalize either. */
function asRenderUiPayload(value: unknown): RenderUiPayload | null {
  if (typeof value === "object" && value !== null) return value as RenderUiPayload;
  if (typeof value !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return typeof parsed === "object" && parsed !== null ? (parsed as RenderUiPayload) : null;
  } catch {
    return null;
  }
}

/** `null` if there's no string `jsx` yet — an in-flight or malformed call renders as nothing rather than an empty artifact card. */
export function parseRenderUiArtifact(payload: unknown): DeepAgentRunArtifact | null {
  const parsed = asRenderUiPayload(payload);
  if (!parsed) return null;
  const code = toOptionalString(parsed.jsx);
  if (!code) return null;
  return {
    title: toOptionalString(parsed.title),
    code,
    language: "tsx",
    sourceTool: RENDER_UI_TOOL_NAME,
  };
}

interface PersistedToolCall {
  name?: unknown;
  args?: unknown;
}

/**
 * Replays every `render_ui` call in a persisted assistant message's
 * `tool_calls` — reads `args` (see module docstring), not the paired
 * tool-role echo message.
 */
export function extractRenderUiArtifacts(toolCalls: unknown): DeepAgentRunArtifact[] {
  if (!Array.isArray(toolCalls)) return [];
  const artifacts: DeepAgentRunArtifact[] = [];
  for (const call of toolCalls as PersistedToolCall[]) {
    if (typeof call !== "object" || call === null || call.name !== RENDER_UI_TOOL_NAME) continue;
    const artifact = parseRenderUiArtifact(call.args);
    if (artifact) artifacts.push(artifact);
  }
  return artifacts;
}
