"use client";

/**
 * Deep agent realtime — the 4th WS pattern (beyond invalidate-only /
 * patch-if-cached / in-place-patch from `.cursor/skills/add-ws-handler`):
 * accumulate-then-invalidate. `ai.token` deltas arrive many times a second
 * for one message — that's local component state (a map keyed by
 * `run_uuid`), NOT a TanStack cache patch (ADR 0003 covers PERSISTED server
 * state; a still-streaming reply isn't persisted yet). On a run's terminal
 * event this writes the persisted result straight into the `history` cache
 * (no network round trip — the event already carries the final content), so
 * it becomes the source of truth and the local buffer is superseded.
 *
 * Subscribes ONCE, unconditionally, for the lifetime of the panel — NOT
 * scoped to "the currently open conversation". A conversation only becomes
 * known (`conversationUuid` goes from `null` to a real uuid) AFTER the
 * send-message mutation resolves; if handler registration were gated on
 * that value, the backend's `ai.run.started`/first `ai.token` events for the
 * very run you just kicked off could arrive and get silently dropped before
 * a handler existed to catch them (no buffer yet → every event after `run.started`
 * looks up nothing → gone) — a brand-new conversation's first reply would
 * simply never stream in. Each buffer carries its own `conversationUuid`; the
 * caller filters `runBuffers` by whichever conversation is currently active
 * at RENDER time (props, not a ref/effect timing race).
 *
 * Mounted once per tab by `DeepAgentRunsProvider`; surfaces read their own
 * conversation's runs through `useDeepConversationRuns`, never this hook.
 *
 * Cache writes go under the CHAT's scope key (`useDeepAgentScope().scopeKey`,
 * read through a ref so the handlers, bound once, see the current pick), not
 * the bus's `scopeKey` — the deliberate exception to docs/guides/realtime.md
 * "Handler contract": the chat's history / pending queries are keyed by the
 * pill's selection, which may differ from the page's `?company=`, and a live
 * reply must land in the thread on screen. The `ai:` stream carries no company
 * and is never selection-filtered: the buffers are local state and a run
 * started before a selection change still finishes into its buffer.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { breadcrumb, reportMessage } from "@/shared/lib";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import { deepAgentKeys } from "../api/query-keys";
import { toAllowOptions } from "../lib/allow-options";
import { patchHistoryWithMessage } from "../lib/patch-history-cache";
import { useDeepAgentScope } from "../model/deep-agent-scope";
import type { DeepAgentRunBuffer, DeepAgentRunToolCall } from "../model/types";

const TERMINAL_STATUSES = new Set<DeepAgentRunBuffer["status"]>([
  "completed",
  "error",
  "cancelled",
  "pending",
]);

function startBuffer(runUuid: string, conversationUuid: string, model: string): DeepAgentRunBuffer {
  return {
    runUuid,
    conversationUuid,
    model,
    content: "",
    reasoning: "",
    toolCalls: [],
    artifacts: [],
    status: "streaming",
    lastSeq: 0,
  };
}

export function useDeepAgentRealtime({ enabled = true }: { enabled?: boolean } = {}) {
  const queryClient = useQueryClient();
  // The chat's scope key, current at the time an event lands (the handlers below are bound once).
  const { scopeKey: chatScopeKey } = useDeepAgentScope();
  const scopeKeyRef = useRef(chatScopeKey);
  scopeKeyRef.current = chatScopeKey;
  const [buffers, setBuffers] = useState<Map<string, DeepAgentRunBuffer>>(new Map());
  // Runs whose completion re-reads the history instead of appending the final
  // message alone — see `ai.run.completed`: a run that called a tool (its reply is
  // saved as several messages — each step's tool calls and results, then the text),
  // a run restored after a reload (its earlier steps were never seen), and a
  // regenerate (its reply forks the thread, and only a read brings the fork's
  // `sibling_count` for the branch switcher).
  const runsReadBackRef = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) return;
    /** Runs whose seq gap was already reported — one event per run, not per late delta (F109). */
    const degradedReported = new Set<string>();

    const applySeq = (
      buffer: DeepAgentRunBuffer,
      seq: number,
    ): { buffer: DeepAgentRunBuffer; inOrder: boolean } => {
      const inOrder = buffer.lastSeq === 0 || seq === buffer.lastSeq + 1;
      if (!inOrder && !degradedReported.has(buffer.runUuid)) {
        // Runs inside a state updater (may re-run under StrictMode) — the Set keeps it idempotent.
        degradedReported.add(buffer.runUuid);
        const data = { runUuid: buffer.runUuid, expectedSeq: buffer.lastSeq + 1, receivedSeq: seq };
        breadcrumb("realtime.ai", "seq gap — run degraded", data, "warning");
        reportMessage("Deep agent stream degraded: out-of-order seq", {
          tags: { flow: "deep_agent_stream", realtime: "ai" },
          fingerprint: ["deep-agent-seq-gap"],
          extra: data,
        });
      }
      return {
        buffer: { ...buffer, lastSeq: seq, status: inOrder ? buffer.status : "degraded" },
        inOrder,
      };
    };

    const runsReadBack = runsReadBackRef.current;

    const update = (
      runUuid: string,
      updater: (buffer: DeepAgentRunBuffer) => DeepAgentRunBuffer,
    ) => {
      setBuffers((prev) => {
        const existing = prev.get(runUuid);
        if (!existing) return prev;
        const next = new Map(prev);
        next.set(runUuid, updater(existing));
        return next;
      });
    };

    const unbind = [
      realtimeEventBus.onAi("ai.run.started", (_qc, _cid, data, meta) => {
        setBuffers((prev) => {
          const next = new Map(prev);
          next.set(meta.run_uuid, {
            ...startBuffer(meta.run_uuid, meta.conversation_uuid, data.model),
            lastSeq: meta.seq,
          });
          return next;
        });
      }),

      realtimeEventBus.onAi("ai.token", (_qc, _cid, data, meta) => {
        update(meta.run_uuid, (buffer) => {
          const { buffer: seqed, inOrder } = applySeq(buffer, meta.seq);
          // Once degraded, stop appending — a missed delta means further
          // text would be wrong, not just late. Wait for the terminal
          // event's history patch instead of guessing.
          if (!inOrder || seqed.status === "degraded" || seqed.joinedMidStream) return seqed;
          return { ...seqed, content: seqed.content + data.delta };
        });
      }),

      realtimeEventBus.onAi("ai.reasoning", (_qc, _cid, data, meta) => {
        update(meta.run_uuid, (buffer) => {
          const { buffer: seqed, inOrder } = applySeq(buffer, meta.seq);
          if (!inOrder || seqed.status === "degraded" || seqed.joinedMidStream) return seqed;
          return { ...seqed, reasoning: seqed.reasoning + data.delta };
        });
      }),

      // Carries no content, but it takes a `seq` — skipping it would read as a gap.
      realtimeEventBus.onAi("ai.step", (_qc, _cid, _data, meta) => {
        update(meta.run_uuid, (buffer) => applySeq(buffer, meta.seq).buffer);
      }),

      realtimeEventBus.onAi("ai.tool_call", (_qc, _cid, data, meta) => {
        runsReadBack.add(meta.run_uuid);
        update(meta.run_uuid, (buffer) => {
          const { buffer: seqed } = applySeq(buffer, meta.seq);
          const call: DeepAgentRunToolCall = {
            toolCallId: `${meta.run_uuid}:${seqed.toolCalls.length}`,
            tool: data.tool,
            args: data.args,
            status: "called",
            contentOffset: seqed.content.length,
          };
          return { ...seqed, toolCalls: [...seqed.toolCalls, call] };
        });
      }),

      realtimeEventBus.onAi("ai.tool_result", (_qc, _cid, data, meta) => {
        update(meta.run_uuid, (buffer) => {
          const { buffer: seqed } = applySeq(buffer, meta.seq);
          let matched = false;
          const toolCalls = seqed.toolCalls.map((call) => {
            if (matched || call.tool !== data.tool || call.status === "result") return call;
            matched = true;
            return { ...call, status: "result" as const, result: data.content };
          });
          return { ...seqed, toolCalls };
        });
      }),

      realtimeEventBus.onAi("ai.artifact.generated", (_qc, _cid, data, meta) => {
        update(meta.run_uuid, (buffer) => {
          const { buffer: seqed } = applySeq(buffer, meta.seq);
          return {
            ...seqed,
            artifacts: [
              ...seqed.artifacts,
              {
                title: data.title,
                code: data.code,
                language: data.language,
                sourceTool: data.source_tool,
              },
            ],
          };
        });
      }),

      realtimeEventBus.onAi("ai.action.pending", (_qc, _cid, data, meta) => {
        update(meta.run_uuid, (buffer) => ({
          ...applySeq(buffer, meta.seq).buffer,
          status: "pending",
          pendingUuid: data.pending_uuid,
          pendingActions: data.actions,
          pendingAllowOptions: toAllowOptions(data.allow_options),
        }));
        void queryClient.invalidateQueries({
          queryKey: deepAgentKeys.pending(scopeKeyRef.current, meta.conversation_uuid),
        });
      }),

      // A gated call ran without a card (the tool was allowed earlier). Voice ones have
      // no run — `useVoiceSession` shows those. Whether it takes a place in the run's
      // `seq` is not specified: advance only when it carries one, so neither way reads
      // as a gap.
      realtimeEventBus.onAi("ai.action.auto_approved", (_qc, _cid, data, meta) => {
        if (!meta.run_uuid) return;
        update(meta.run_uuid, (buffer) => {
          const seqed = meta.seq > 0 ? applySeq(buffer, meta.seq).buffer : buffer;
          return {
            ...seqed,
            autoApproved: [
              ...(seqed.autoApproved ?? []),
              { tool: data.tool, summary: data.summary, toolCallId: data.tool_call_id },
            ],
          };
        });
      }),

      realtimeEventBus.onAi("ai.todos", (_qc, _cid, data, meta) => {
        update(meta.run_uuid, (buffer) => ({
          ...applySeq(buffer, meta.seq).buffer,
          todos: Array.isArray(data.todos) ? data.todos : [],
        }));
      }),

      realtimeEventBus.onAi("ai.run.resumed", (_qc, _cid, _data, meta) => {
        // Not terminal — the run continues; more token/tool events follow,
        // ending in a real terminal event.
        update(meta.run_uuid, (buffer) => ({
          ...applySeq(buffer, meta.seq).buffer,
          status: "streaming",
          pendingUuid: undefined,
          pendingActions: undefined,
          pendingAllowOptions: undefined,
        }));
      }),

      realtimeEventBus.onAi("ai.run.completed", (_qc, _cid, data, meta) => {
        update(meta.run_uuid, (buffer) => ({
          ...applySeq(buffer, meta.seq).buffer,
          status: "completed",
          messageUuid: data.message_uuid,
        }));
        if (runsReadBack.delete(meta.run_uuid)) {
          // What the event does not carry — the steps before the final text (tool
          // calls + results), a fork's `sibling_count` — is only in the saved history;
          // appending the final message alone would drop the reply's tool cards the
          // moment the live buffer gives way to it. The buffer stays on screen until
          // the refetch brings the whole reply.
          void queryClient.invalidateQueries({
            queryKey: deepAgentKeys.history(scopeKeyRef.current, meta.conversation_uuid),
          });
          return;
        }
        patchHistoryWithMessage(queryClient, scopeKeyRef.current, meta.conversation_uuid, {
          uuid: data.message_uuid,
          role: "assistant",
          content: data.content,
          created_at: new Date().toISOString(),
          attachments: [],
        });
      }),

      // No message_uuid on error/cancelled — nothing to patch directly, so
      // this is the one case that still refetches. Rare relative to every
      // normal turn (the completed path above), so the cost is acceptable.
      realtimeEventBus.onAi("ai.run.error", (_qc, _cid, data, meta) => {
        // The backend already failed the run; this is the user-facing trace of it —
        // a warning with the run/conversation ids, message trimmed (LLM/tool text).
        const trail = { runUuid: meta.run_uuid, conversationUuid: meta.conversation_uuid };
        breadcrumb("realtime.ai", "run error", trail, "error");
        reportMessage("Deep agent run failed", {
          tags: { flow: "deep_agent_run", realtime: "ai" },
          fingerprint: ["deep-agent-run-error"],
          extra: { ...trail, message: data.message?.slice(0, 200) ?? null },
        });
        update(meta.run_uuid, (buffer) => ({
          ...applySeq(buffer, meta.seq).buffer,
          status: "error",
          error: data.message,
        }));
        void queryClient.invalidateQueries({
          queryKey: deepAgentKeys.history(scopeKeyRef.current, meta.conversation_uuid),
        });
      }),

      realtimeEventBus.onAi("ai.run.cancelled", (_qc, _cid, _data, meta) => {
        update(meta.run_uuid, (buffer) => ({
          ...applySeq(buffer, meta.seq).buffer,
          status: "cancelled",
        }));
        void queryClient.invalidateQueries({
          queryKey: deepAgentKeys.history(scopeKeyRef.current, meta.conversation_uuid),
        });
      }),

      realtimeEventBus.onAi("ai.conversation.titled", (_qc, _cid, _data, meta) => {
        void queryClient.invalidateQueries({
          queryKey: deepAgentKeys.detail(scopeKeyRef.current, meta.conversation_uuid),
        });
        void queryClient.invalidateQueries({ queryKey: deepAgentKeys.lists(scopeKeyRef.current) });
      }),
    ];

    return () => unbind.forEach((fn) => fn());
  }, [queryClient, enabled]);

  const runBuffers = useMemo(() => Array.from(buffers.values()), [buffers]);
  const activeRunBuffers = useMemo(
    () =>
      runBuffers.filter(
        (buffer) => !TERMINAL_STATUSES.has(buffer.status) || buffer.status === "pending",
      ),
    [runBuffers],
  );

  /**
   * The send endpoints answer 202 with the run's uuid before its first event
   * lands: registering it here shows the reply's typing state at once, and if
   * `ai.run.started` was missed (socket reconnecting) the later events still
   * find a buffer to stream into instead of being dropped. A buffer that
   * already exists (the event won the race) is left alone. `refetchOnComplete`
   * makes the run's completion read the history back (a regenerate: the reply
   * forks the thread) rather than append the final message.
   */
  const expectRun = useCallback(
    (runUuid: string, conversationUuid: string, options?: { refetchOnComplete?: boolean }) => {
      if (options?.refetchOnComplete) runsReadBackRef.current.add(runUuid);
      setBuffers((prev) => {
        if (prev.has(runUuid)) return prev;
        const next = new Map(prev);
        next.set(runUuid, startBuffer(runUuid, conversationUuid, ""));
        return next;
      });
    },
    [],
  );

  /**
   * After a reload the socket only sees what happens next: the runs that were already
   * going (`GET .../runs`) and the approvals waiting on the user (`GET .../pending`) are
   * rebuilt here. A `running` run shows what the agent is doing and gets its reply
   * whole at the end; an `awaiting_approval` one gets its approval card back (the list
   * has no run uuid, so approvals pair with paused runs in order — one each in
   * practice). A run already in the map (its events arrived first) is left alone.
   */
  const restoreRuns = useCallback(
    (conversationUuid: string, runs: RestorableRun[], pendings: RestorablePending[]) => {
      setBuffers((prev) => {
        let next: Map<string, DeepAgentRunBuffer> | null = null;
        let pendingIndex = 0;
        for (const run of runs) {
          if (prev.has(run.uuid)) continue;
          const base = {
            ...startBuffer(run.uuid, conversationUuid, run.model ?? ""),
            restored: true,
          };
          let buffer: DeepAgentRunBuffer | null = null;
          if (run.status === "running") {
            runsReadBackRef.current.add(run.uuid);
            buffer = { ...base, joinedMidStream: true };
          } else if (run.status === "awaiting_approval") {
            const pending = pendings[pendingIndex];
            pendingIndex += 1;
            buffer = {
              ...base,
              status: "pending",
              pendingUuid: pending?.uuid,
              pendingActions: pending?.action,
              pendingAllowOptions: toAllowOptions(pending?.allow_options),
            };
          }
          if (!buffer) continue;
          next ??= new Map(prev);
          next.set(run.uuid, buffer);
        }
        return next ?? prev;
      });
    },
    [],
  );

  /**
   * Drops restored runs the server no longer lists as active — they finished while
   * their closing event was missed (e.g. between the list and the socket joining),
   * so the reply is in the history now, not on its way.
   */
  const dropRestoredRuns = useCallback(
    (conversationUuid: string, stillActive: ReadonlySet<string>) => {
      setBuffers((prev) => {
        let next: Map<string, DeepAgentRunBuffer> | null = null;
        for (const buffer of prev.values()) {
          if (
            buffer.restored &&
            buffer.conversationUuid === conversationUuid &&
            (buffer.status === "streaming" || buffer.status === "pending") &&
            !stillActive.has(buffer.runUuid)
          ) {
            next ??= new Map(prev);
            next.delete(buffer.runUuid);
          }
        }
        return next ?? prev;
      });
    },
    [],
  );

  return { runBuffers, activeRunBuffers, expectRun, restoreRuns, dropRestoredRuns };
}

/** The part of `GET .../runs` a restore needs. */
export interface RestorableRun {
  uuid: string;
  status: string;
  model?: string | null;
}

/** The part of `GET .../pending` a restore needs. */
export interface RestorablePending {
  uuid: string;
  action?: unknown;
  allow_options?: Record<string, unknown[]>;
}
