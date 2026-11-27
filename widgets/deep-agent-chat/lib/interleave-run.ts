import type { DeepAgentRunToolCall } from "@/features/deep-agent";

/** One piece of a streaming reply, in the order the backend sent it. */
export type RunSegment =
  | { kind: "text"; key: string; text: string }
  | { kind: "calls"; key: string; calls: DeepAgentRunToolCall[] };

/**
 * A streaming reply as the backend sent it: text and tool calls interleaved. Each call
 * remembers how much text had arrived when it was made (`contentOffset`), so "I'll check
 * the drivers…" reads above the cards of the check, not under them. Calls made at the
 * same point share one group; a call without an offset (older buffers) goes first.
 */
export function interleaveRun(content: string, calls: DeepAgentRunToolCall[]): RunSegment[] {
  const segments: RunSegment[] = [];
  let cursor = 0;
  const pushText = (end: number) => {
    const text = content.slice(cursor, end);
    if (text.trim()) segments.push({ kind: "text", key: `text-${cursor}`, text });
    cursor = Math.max(cursor, end);
  };

  const ordered = [...calls].sort((a, b) => (a.contentOffset ?? 0) - (b.contentOffset ?? 0));
  for (const call of ordered) {
    const offset = Math.min(Math.max(call.contentOffset ?? 0, cursor), content.length);
    pushText(offset);
    const last = segments[segments.length - 1];
    if (last?.kind === "calls" && cursor === offset && last.key === `calls-${offset}`) {
      last.calls.push(call);
    } else {
      segments.push({ kind: "calls", key: `calls-${offset}`, calls: [call] });
    }
  }
  pushText(content.length);
  return segments;
}
