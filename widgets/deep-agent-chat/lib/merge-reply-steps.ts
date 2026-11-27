import type { DeepMessageRead } from "@/features/deep-agent";

/** One saved row's share of the reply, in the order the agent produced it. */
export interface ReplyBlock {
  text: string | null;
  /** The row's `tool_calls` — its generated views (`render_ui`) are drawn right after its text. */
  toolCalls: unknown;
}

/** One reply of the thread: the message to draw, and the saved rows it was folded from. */
export interface ReplyStep {
  message: DeepMessageRead;
  /**
   * The rows' texts and generated views in order — "Here's the picture:" then its card,
   * then the summary — so a view keeps its place under the sentence that introduced it.
   * `message.content` is the same text joined, for Copy.
   */
  blocks: ReplyBlock[];
  /** The assistant rows' uuids, in order — their tool calls belong to this reply. */
  stepUuids: string[];
  /**
   * The row the branch switcher keys on: the reply's step that has alternates (after a
   * regenerate, its first one), else the first step. `siblings` / `select-branch` take it.
   */
  branchUuid: string;
}

/**
 * The saved thread keeps one reply as several rows — an assistant row per tool round
 * ("I'll check…" + the calls), the tool rows with the results, then the assistant row
 * with the answer. Shown row by row each piece got its own Copy / Regenerate / time,
 * so one answer read as three. This folds every uninterrupted run of assistant rows
 * into ONE message: the FIRST row's uuid (Regenerate forks there, so the whole reply is
 * redone and the old one stays intact on its branch; `select-branch` on a row that has
 * rows after it shows that branch down to its leaf — checked on dev 2026-10-10), the
 * rows' texts joined as paragraphs, their `tool_calls` and attachments together, the
 * largest `sibling_count` among the rows (see `branchUuid`) and the LAST row's
 * `created_at` — when the reply was done. Tool rows are dropped: their results are
 * paired into the calls separately (`pairPersistedToolCalls`). A user message starts
 * the next reply.
 */
export function mergeReplySteps(messages: DeepMessageRead[]): ReplyStep[] {
  const merged: ReplyStep[] = [];
  let steps: DeepMessageRead[] = [];

  const flush = () => {
    const first = steps[0];
    if (!first) return;
    const last = steps[steps.length - 1]!;
    const fork = steps.find((step) => (step.sibling_count ?? 1) > 1) ?? first;
    const texts = steps.map((step) => step.content?.trim()).filter(Boolean);
    const toolCalls = steps.flatMap((step) =>
      Array.isArray(step.tool_calls) ? (step.tool_calls as unknown[]) : [],
    );
    merged.push({
      message: {
        ...first,
        content: texts.length > 0 ? texts.join("\n\n") : null,
        tool_calls: toolCalls.length > 0 ? toolCalls : null,
        attachments: steps.flatMap((step) => step.attachments ?? []),
        sibling_count: fork.sibling_count ?? 1,
        created_at: last.created_at,
      },
      blocks: steps.map((step) => ({
        text: step.content?.trim() || null,
        toolCalls: step.tool_calls ?? null,
      })),
      stepUuids: steps.map((step) => step.uuid),
      branchUuid: fork.uuid,
    });
    steps = [];
  };

  for (const message of messages) {
    if (message.role === "assistant") {
      steps.push(message);
      continue;
    }
    if (message.role === "tool") continue;
    flush();
    merged.push({
      message,
      blocks: [{ text: message.content?.trim() || null, toolCalls: message.tool_calls ?? null }],
      stepUuids: [],
      branchUuid: message.uuid,
    });
  }
  flush();
  return merged;
}
