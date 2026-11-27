import type { DeepAgentRunToolCall } from "@/features/deep-agent";

/** A tool call's chip in the card (Figma 4769:96468). */
export type ToolCallStatus = "pending" | "completed" | "awaiting" | "error" | "denied";

/**
 * A tool result that reports a failure — `{error: "…"}` or `{is_error: true}`, the
 * shapes the agent's tools return (the result itself is untyped).
 */
export function isFailedToolResult(result: unknown): boolean {
  if (!result || typeof result !== "object" || Array.isArray(result)) return false;
  const record = result as Record<string, unknown>;
  return record.is_error === true || Boolean(record.error);
}

/** A live call's chip: running until its result lands, then completed or failed. */
export function toolCallStatus(call: DeepAgentRunToolCall): ToolCallStatus {
  if (call.status === "called") return "pending";
  return isFailedToolResult(call.result) ? "error" : "completed";
}
