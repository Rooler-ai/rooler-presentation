import type { DeepMessageRead } from "@/features/deep-agent";
// The constant straight from its module: the feature's barrel pulls in the auth client.
import { RENDER_UI_TOOL_NAME } from "@/features/deep-agent/lib";
import { isFailedToolResult, type ToolCallStatus } from "./tool-call-status";

/** One tool call of a saved assistant message, with its result when the thread has one. */
export interface PersistedToolCall {
  key: string;
  name: string;
  args: unknown;
  /** The paired tool-role message's content; absent when the call never returned. */
  result?: string;
}

interface RawToolCall {
  id?: unknown;
  name?: unknown;
  args?: unknown;
}

const isRawToolCall = (value: unknown): value is RawToolCall =>
  typeof value === "object" && value !== null;

/**
 * History keeps a call and its result apart: an assistant message carries
 * `tool_calls: [{id, name, args}]` and the tool-role messages right after it carry
 * the results (`tool_call_id`, `name`, `content`). Ids repeat from step to step
 * (`call_0` every time), so a result is looked up only among the tool rows that
 * directly follow its call — by id, then by name, then by position.
 *
 * `render_ui` is left out: it renders as a generated view, not a card.
 */
export function pairPersistedToolCalls(
  messages: DeepMessageRead[],
): Map<string, PersistedToolCall[]> {
  const byMessage = new Map<string, PersistedToolCall[]>();
  messages.forEach((message, index) => {
    if (message.role !== "assistant" || !Array.isArray(message.tool_calls)) return;
    const results: DeepMessageRead[] = [];
    for (let next = index + 1; next < messages.length; next += 1) {
      const row = messages[next];
      if (!row || row.role !== "tool") break;
      results.push(row);
    }
    const unused = new Set(results);
    const take = (match: (row: DeepMessageRead) => boolean) => {
      const row = results.find((candidate) => unused.has(candidate) && match(candidate));
      if (row) unused.delete(row);
      return row;
    };

    const calls = message.tool_calls
      .filter(isRawToolCall)
      .map((call, position): PersistedToolCall | null => {
        const name = typeof call.name === "string" ? call.name : "";
        if (name === RENDER_UI_TOOL_NAME) return null;
        const id = typeof call.id === "string" ? call.id : null;
        const row =
          (id !== null ? take((r) => r.tool_call_id === id) : undefined) ??
          (name ? take((r) => r.name === name) : undefined) ??
          take((r) => results.indexOf(r) === position);
        return {
          key: `${message.uuid}:${position}`,
          name: name || "Tool call",
          args: call.args ?? {},
          result: row ? (row.content ?? "") : undefined,
        };
      })
      .filter((call): call is PersistedToolCall => call !== null);

    if (calls.length > 0) byMessage.set(message.uuid, calls);
  });
  return byMessage;
}

/** A saved call's chip: failed or completed by its result; still open without one. */
export function persistedToolCallStatus(call: PersistedToolCall): ToolCallStatus {
  if (call.result === undefined) return "pending";
  let parsed: unknown = call.result;
  try {
    parsed = JSON.parse(call.result);
  } catch {
    // Plain text — the usual shape of a tool's reply.
  }
  return isFailedToolResult(parsed) ? "error" : "completed";
}
