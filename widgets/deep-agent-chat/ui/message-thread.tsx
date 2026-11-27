"use client";

import * as React from "react";
import { motion, useReducedMotion, type Transition } from "motion/react";
import { useStickToBottomContext } from "use-stick-to-bottom";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/shared/ui/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/shared/ui/components/ai-elements/message";
import { Shimmer } from "@/shared/ui/components/ai-elements/shimmer";
import { IconStar06 } from "@/shared/ui/icons";
import {
  useDeepConversationRuns,
  useDeepMessagesHistoryQuery,
  useRestoreConversationRuns,
  RENDER_UI_TOOL_NAME,
  extractRenderUiArtifacts,
  parseRenderUiArtifact,
} from "@/features/deep-agent";
import type { DeepAgentRunBuffer, DeepAgentRunToolCall } from "@/features/deep-agent";
import type { PendingMessage } from "../lib/bubble-attachment";
import { peekJustSent, releaseJustSent } from "../lib/just-sent";
import { useAgentDebug } from "../lib/use-agent-debug";
import { SHOW_TOOL_CALLS_TO_EVERYONE } from "../lib/tool-calls-visibility";
import { MessageBubble, USER_BUBBLE } from "./message-bubble";
import { UserMessageText } from "./user-message-text";
import { BubbleAttachments } from "./bubble-attachments";
import { TypingIndicator } from "./typing-indicator";
import { PendingActionStatus } from "./pending-action-status";
import { AutoApprovedChips } from "./auto-approved-chip";
import { ToolCallCard, ToolCallSection } from "./tool-call-card";
import { ToolCallsGroup } from "./tool-calls-group";
import { cleanToolResult } from "../lib/strip-untrusted-markers";
import { toolCallStatus } from "../lib/tool-call-status";
import { CALLING_TOOLS_PHRASE, THINKING_PHRASE, toolStatusPhrase } from "../lib/tool-status-phrase";
import { useQuietFor } from "../lib/use-quiet-for";
import { interleaveRun } from "../lib/interleave-run";
import { toolCardName } from "../lib/connected-app-tool";
import { latestTodos, WRITE_TODOS_TOOL } from "../lib/todos";
import { TodoList } from "./todo-list";
import { mergeReplySteps } from "../lib/merge-reply-steps";

import { pairPersistedToolCalls, type PersistedToolCall } from "../lib/persisted-tool-calls";
import { ArtifactCard } from "./artifact-card";
import { QueuedMessagesList } from "./queued-messages-list";

/** How long the text may pause before "Rooler ••• Thinking…" shows under it. */
const TEXT_PAUSE_MS = 800;

interface MessageThreadProps {
  /** `null` = a thread not started yet (empty state). Its live runs come from `DeepAgentRunsProvider`. */
  conversationUuid: string | null;
  /**
   * The first message of a thread that is still being created: shown as the
   * user's bubble with the typing dots under it until the thread's history
   * has it — so the page can turn into the thread the moment Send is pressed.
   */
  pendingMessage?: PendingMessage | null;
  /**
   * Classes for the message column. The scroller itself always spans the full
   * width, so its scrollbar sits at the frame's right edge; a page narrows and
   * centres the column here instead of around the thread.
   */
  contentClassName?: string;
  /** Lift the "scroll to bottom" button above anything floating over the thread's bottom. */
  scrollButtonClassName?: string;
  /**
   * Extra px of room under the last message (and for the scroll button) — what floats
   * over the composer right now, e.g. the approval bar.
   */
  bottomInset?: number;
}

/**
 * `render_ui`'s `ai.tool_call` never carries `args` (see
 * `render-ui-artifact.ts`) — nothing to preview until the matching
 * `ai.tool_result` lands, so this shimmers instead of the generic collapsed
 * Tool accordion in the meantime.
 */
function RenderUiToolCall({
  call,
  isStreaming,
}: {
  call: DeepAgentRunToolCall;
  isStreaming: boolean;
}) {
  const artifact = call.status === "result" ? parseRenderUiArtifact(call.result) : null;
  if (!artifact) return <Shimmer>Generating view…</Shimmer>;
  return <ArtifactCard artifact={artifact} isStreaming={isStreaming} />;
}

/**
 * A live tool call — its parameters (Figma 4769:96468 shows only those); the raw result
 * too in debug mode.
 */
function ToolCallDetails({
  call,
  showResult,
}: {
  call: DeepAgentRunToolCall;
  showResult: boolean;
}) {
  return (
    <ToolCallCard name={toolCardName(call.tool, call.args)} status={toolCallStatus(call)}>
      <ToolCallSection label="Parameters" value={call.args ?? {}} />
      {showResult && call.status === "result" && (
        <ToolCallSection label="Result" value={cleanToolResult(call.result)} wrap />
      )}
    </ToolCallCard>
  );
}

/**
 * What the agent is doing, in plain words, for the line under "Rooler •••": the
 * running tool's phrase, "Thinking…" between tools, nothing before the first one.
 */
function workingStatus(buffer: DeepAgentRunBuffer): string | undefined {
  const calls = buffer.toolCalls.filter((call) => call.tool !== RENDER_UI_TOOL_NAME);
  const running = [...calls].reverse().find((call) => call.status === "called");
  if (running) return toolStatusPhrase(running.tool, running.args);
  return calls.length > 0 ? THINKING_PHRASE : undefined;
}

/**
 * A reply still streaming: its tool calls as cards (Figma 4769:96468) — or, when they
 * are hidden (`SHOW_TOOL_CALLS_TO_EVERYONE` off, not debug mode), a short changing line
 * saying what the agent is doing — generated views and the reply itself. A call that
 * waits for the user's approval leaves its trace here either way (the question itself
 * is over the composer); the model's reasoning is debug mode.
 */
function StreamingRunMessage({
  buffer,
  debug,
  showToolCalls,
}: {
  buffer: DeepAgentRunBuffer;
  debug: boolean;
  showToolCalls: boolean;
}) {
  const isStreaming = buffer.status === "streaming";
  // The agent is at work but not writing: before its first words, while a tool runs, or
  // when the text has paused (thinking, about to call a tool). Without a line at the
  // bottom then, a reply that stopped mid-way looked stuck — the new tool cards appear
  // above the text, out of sight.
  const textPaused = useQuietFor(buffer.content.length, TEXT_PAUSE_MS);
  const toolCalls = buffer.toolCalls.filter(
    (call) => call.tool !== RENDER_UI_TOOL_NAME && call.tool !== WRITE_TODOS_TOOL,
  );
  const todos =
    buffer.todos ??
    latestTodos(buffer.toolCalls.map((call) => ({ name: call.tool, args: call.args })));
  const renderUiCalls = buffer.toolCalls.filter((call) => call.tool === RENDER_UI_TOOL_NAME);
  const toolRunning = toolCalls.some((call) => call.status === "called");
  const buildingView = buffer.toolCalls.some(
    (call) => call.tool === RENDER_UI_TOOL_NAME && call.status === "called",
  );
  const showWorking =
    isStreaming && !buildingView && (!buffer.content || toolRunning || textPaused);
  // With the cards on: "Calling tools…" while one runs, "Thinking…" otherwise once
  // there is something on screen, the indicator's own "Thinking…" before that. Off: the per-tool phrase.
  const workingLabel = showToolCalls
    ? toolRunning
      ? CALLING_TOOLS_PHRASE
      : buffer.content || buffer.toolCalls.length > 0
        ? THINKING_PHRASE
        : undefined
    : workingStatus(buffer);

  return (
    <Message from="assistant">
      <MessageContent>
        {debug && buffer.reasoning && (
          <details className="text-xs text-label-tertiary">
            <summary className="cursor-pointer">Reasoning</summary>
            <p className="mt-1 whitespace-pre-wrap">{buffer.reasoning}</p>
          </details>
        )}

        {todos && <TodoList todos={todos} live={isStreaming} />}
        {/* The reply's tool calls as one folded line above its text, counting up while it
            runs; the generated views stay in the order the backend sent them. */}
        {showToolCalls && toolCalls.length > 0 && (
          <ToolCallsGroup count={toolCalls.length} running={toolRunning}>
            {toolCalls.map((call) => (
              <ToolCallDetails key={call.toolCallId} call={call} showResult={debug} />
            ))}
          </ToolCallsGroup>
        )}
        {interleaveRun(buffer.content, renderUiCalls).map((segment) =>
          segment.kind === "text" ? (
            <MessageResponse key={segment.key}>{segment.text}</MessageResponse>
          ) : (
            segment.calls.map((call) => (
              <RenderUiToolCall key={call.toolCallId} call={call} isStreaming={isStreaming} />
            ))
          ),
        )}

        {buffer.artifacts.map((artifact, index) => (
          <ArtifactCard
            key={`${buffer.runUuid}-artifact-${index}`}
            artifact={artifact}
            isStreaming={isStreaming}
          />
        ))}

        {buffer.autoApproved && <AutoApprovedChips actions={buffer.autoApproved} />}
        {showWorking && <TypingIndicator status={workingLabel} />}
        {/* The question and its buttons wait over the composer (`PendingActionBar`). */}
        {buffer.status === "pending" && (
          <PendingActionStatus
            pendingUuid={buffer.pendingUuid}
            actions={buffer.pendingActions}
            detailed={showToolCalls}
          />
        )}
        {buffer.status === "degraded" && (
          <p className="text-xs text-label-tertiary">Reconnecting — refreshing the reply…</p>
        )}
        {buffer.status === "error" && (
          <p className="text-xs text-destructive">{buffer.error || "Something went wrong."}</p>
        )}
        {buffer.status === "cancelled" && <p className="text-xs text-label-tertiary">Stopped.</p>}
      </MessageContent>
    </Message>
  );
}

/**
 * Appearance of a message that just arrived: a short fade with a slight grow
 * from its corner. No sliding — a moved element would stick out of the
 * scroller for a frame and flash a scrollbar.
 */
const APPEAR: Transition = { duration: 0.22, ease: "easeOut" };

function Appear({ corner, children }: { corner: "right" | "left"; children: React.ReactNode }) {
  return (
    <motion.div
      className="w-full"
      style={{ transformOrigin: corner === "right" ? "100% 100%" : "0% 100%" }}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={APPEAR}
    >
      {children}
    </motion.div>
  );
}

/** A reply that just started appears; replies already in the thread render as they are. */
function Arrive({ play, children }: { play: boolean; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  // Decided once, on mount: flipping later would swap the wrapper and remount
  // the message (a reply mid-stream would restart).
  const [playOnMount] = React.useState(play);
  if (!playOnMount || reduceMotion) return <>{children}</>;
  return <Appear corner="left">{children}</Appear>;
}

/**
 * A user message that was just sent appears. Only the first bubble to mount
 * after a Send plays it (`just-sent`), so the optimistic bubble appears and
 * the persisted copy that replaces it does not appear a second time.
 */
function SentMessage({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  // Peek in render (pure, StrictMode-safe); the effect marks it used.
  const [mark] = React.useState(() => (enabled ? peekJustSent() : null));
  React.useEffect(() => {
    if (mark !== null) releaseJustSent(mark);
  }, [mark]);
  if (mark === null || reduceMotion) return <>{children}</>;
  return <Appear corner="right">{children}</Appear>;
}

/** Scrolls the thread to the bottom whenever `signal` changes to a new send. */
function ScrollToBottomOnSend({ signal }: { signal: string | number | null }) {
  const { scrollToBottom } = useStickToBottomContext();
  React.useEffect(() => {
    if (signal !== null) void scrollToBottom();
  }, [signal, scrollToBottom]);
  return null;
}

/**
 * Which user messages arrived after the thread was opened. The first loaded
 * history of a conversation is the baseline — including the persisted copy of
 * a first message that was already shown optimistically, so it does not play
 * twice; any user message after that is new and plays its arrival.
 */
function useIsNewUserMessage(
  conversationUuid: string | null,
  loaded: boolean,
  uuids: string[],
): (uuid: string) => boolean {
  const [baseline, setBaseline] = React.useState<{
    conversation: string | null;
    uuids: Set<string>;
  } | null>(null);
  const current = baseline?.conversation === conversationUuid ? baseline : null;
  React.useEffect(() => {
    if (loaded && !current) setBaseline({ conversation: conversationUuid, uuids: new Set(uuids) });
  }, [loaded, current, conversationUuid, uuids]);
  return (uuid) => current !== null && !current.uuids.has(uuid);
}

export function MessageThread({
  conversationUuid,
  pendingMessage,
  contentClassName,
  scrollButtonClassName,
  bottomInset = 0,
}: MessageThreadProps) {
  const { data, isLoading } = useDeepMessagesHistoryQuery(conversationUuid, null);
  const { runBuffers, activeRunBuffers } = useDeepConversationRuns(conversationUuid);
  // After a reload: the reply still being written and the approval still waiting come back.
  useRestoreConversationRuns(conversationUuid);
  const debug = useAgentDebug();
  const showToolCalls = SHOW_TOOL_CALLS_TO_EVERYONE || debug;

  const messages = React.useMemo(
    () => data?.pages.flatMap((page) => page.items ?? []) ?? [],
    [data],
  );
  const persistedUuids = React.useMemo(() => new Set(messages.map((m) => m.uuid)), [messages]);
  // One bubble per reply (`mergeReplySteps`): the saved steps of a reply become one
  // message — one text, one Copy / Regenerate / time row, keyed by its last step.
  const replies = React.useMemo(() => mergeReplySteps(messages), [messages]);
  // A tool row never shows on its own: with the cards on, its result goes into its call's
  // card, and all of a reply's calls fold into one "Used N tools" line on the reply's
  // bubble. With them off a reply that only called tools has nothing to show and is left
  // out — otherwise it would hold an empty 32px slot in the thread.
  const toolCallsByMessage = React.useMemo(() => {
    const byReply = new Map<string, PersistedToolCall[]>();
    if (!showToolCalls) return byReply;
    const byStep = pairPersistedToolCalls(messages);
    for (const { message, stepUuids } of replies) {
      const calls = stepUuids.flatMap((uuid) => byStep.get(uuid) ?? []);
      if (calls.length > 0) byReply.set(message.uuid, calls);
    }
    return byReply;
  }, [messages, replies, showToolCalls]);
  const repliesByUuid = React.useMemo(
    () => new Map(replies.map((reply) => [reply.message.uuid, reply])),
    [replies],
  );
  const visibleMessages = React.useMemo(
    () =>
      replies
        .map(({ message }) => message)
        .filter(
          (m) =>
            m.role !== "tool" &&
            (m.role !== "assistant" ||
              Boolean(m.content?.trim()) ||
              (m.attachments?.length ?? 0) > 0 ||
              extractRenderUiArtifacts(m.tool_calls).length > 0 ||
              toolCallsByMessage.has(m.uuid)),
        ),
    [replies, toolCallsByMessage],
  );

  // Runs whose persisted message hasn't landed in `history` yet keep rendering
  // their local buffer — once the refetch catches up, the persisted row takes
  // over and the buffer is dropped here (not deleted from state; see
  // useDeepAgentRealtime's docstring on why the buffer itself just accumulates).
  // Dropped for good: a reply that later leaves the active branch (a regenerate takes
  // it out of the cache, a branch switch reads another path) must not come back as a
  // second, actionless copy of itself under the thread. A stopped or failed run only
  // says so while it is the latest: once another reply starts (a queued message sent
  // after "Send now"), its "Stopped." would sit below messages that came after it —
  // the buffers render after the saved thread.
  const settledRuns = React.useRef(new Set<string>());
  for (const buffer of runBuffers) {
    if (
      buffer.status === "completed" &&
      buffer.messageUuid &&
      persistedUuids.has(buffer.messageUuid)
    ) {
      settledRuns.current.add(buffer.runUuid);
    }
  }
  const latestRunUuid = runBuffers[runBuffers.length - 1]?.runUuid;
  const visibleBuffers = runBuffers.filter(
    (buffer) =>
      !settledRuns.current.has(buffer.runUuid) &&
      !(
        (buffer.status === "cancelled" || buffer.status === "error") &&
        buffer.runUuid !== latestRunUuid
      ),
  );

  const messageUuids = React.useMemo(() => visibleMessages.map((m) => m.uuid), [visibleMessages]);
  const isNewUserMessage = useIsNewUserMessage(
    conversationUuid,
    Boolean(conversationUuid) && !isLoading && data !== undefined,
    messageUuids,
  );

  const userCount = visibleMessages.filter((m) => m.role === "user").length;

  // The optimistic bubble stays until the thread's last user message is the one sent
  // (same text and number of files).
  const lastUser = [...visibleMessages].reverse().find((m) => m.role === "user");
  const showPending =
    pendingMessage != null &&
    !(
      lastUser &&
      (lastUser.content ?? "") === pendingMessage.text &&
      (lastUser.attachments?.length ?? 0) === pendingMessage.attachments.length
    );
  const pendingBubble = showPending ? (
    <>
      <SentMessage enabled>
        <Message from="user">
          <BubbleAttachments attachments={pendingMessage.attachments} />
          {pendingMessage.text && (
            <MessageContent className={USER_BUBBLE} data-message-bubble="">
              <UserMessageText>{pendingMessage.text}</UserMessageText>
            </MessageContent>
          )}
          {/* The saved message has its Copy / Edit / time row under the bubble (hidden
              until hover, still taking its height). Without the same room here the thread
              below — "Rooler •••" first — dropped by it when the saved copy took over. */}
          <div aria-hidden className="h-[26px]" />
        </Message>
      </SentMessage>
      {activeRunBuffers.length === 0 && <TypingIndicator appear />}
    </>
  ) : null;

  if (!conversationUuid && visibleBuffers.length === 0 && !showPending) {
    return (
      <Conversation>
        <ConversationContent className={contentClassName} scrollClassName="scrollbar-hide">
          <ConversationEmptyState
            icon={<IconStar06 className="size-10 text-label-tertiary" />}
            title="Ask the deep agent"
            description="Browsing, analysis, and generated views — start a new conversation below."
          />
        </ConversationContent>
      </Conversation>
    );
  }

  return (
    <Conversation>
      <ConversationContent className={contentClassName} scrollClassName="scrollbar-hide">
        <ScrollToBottomOnSend signal={showPending ? `pending:${pendingMessage.text}` : userCount} />
        {isLoading && conversationUuid && !showPending && <Shimmer>Loading conversation…</Shimmer>}
        {conversationUuid &&
          visibleMessages.map((message, index) => (
            <SentMessage
              key={message.uuid}
              enabled={message.role === "user" && isNewUserMessage(message.uuid)}
            >
              <MessageBubble
                conversationUuid={conversationUuid}
                message={message}
                branchUuid={repliesByUuid.get(message.uuid)?.branchUuid}
                blocks={repliesByUuid.get(message.uuid)?.blocks}
                isLast={index === visibleMessages.length - 1 && visibleBuffers.length === 0}
                toolCalls={toolCallsByMessage.get(message.uuid)}
                showToolResults={debug}
              />
            </SentMessage>
          ))}
        {pendingBubble}
        {conversationUuid &&
          visibleBuffers.map((buffer) => (
            // While the optimistic first message is up, its dots already sit in this
            // spot: the reply takes over in place instead of arriving a second time.
            <Arrive key={buffer.runUuid} play={!showPending}>
              <StreamingRunMessage buffer={buffer} debug={debug} showToolCalls={showToolCalls} />
            </Arrive>
          ))}
        {conversationUuid && <QueuedMessagesList conversationUuid={conversationUuid} />}
        {bottomInset > 0 && (
          <div aria-hidden className="shrink-0" style={{ height: bottomInset }} />
        )}
      </ConversationContent>
      <ConversationScrollButton
        className={scrollButtonClassName}
        style={bottomInset > 0 ? { marginBottom: bottomInset } : undefined}
      />
    </Conversation>
  );
}
