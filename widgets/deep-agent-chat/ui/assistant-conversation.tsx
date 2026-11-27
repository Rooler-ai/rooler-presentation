"use client";

/**
 * The body of the AI chat, shared by the full page (Figma 4646:88499) and the side
 * panel (Figma 3152:42727): a new thread is the greeting + composer + starter cards
 * over the drifting glow; an open thread is the message list with the composer
 * docked under it. The host owns the thread's uuid (the page keeps it in the URL,
 * the panel in state) and wraps this in its own chrome — history column and pin
 * button on the page, the header with History / New on the panel.
 *
 * A paused run's question (Reject / Accept) docks over the composer — `PendingActionBar` —
 * and the thread grows its bottom room by the bar's height so nothing hides under it.
 *
 * `variant` only sets the widths: the page centres a 660px column with a 732px bar;
 * the panel fills its ~480px.
 */
import { useEffect, useRef, useState } from "react";
import { useDeepMessagesHistoryQuery } from "@/features/deep-agent";
import { isNotFoundError } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { useDeepConversationQuery } from "@/features/deep-agent";
import type { PendingMessage } from "../lib/bubble-attachment";
import { ConversationUnavailable } from "./conversation-unavailable";
import { useVoiceSession } from "../lib/use-voice-session";
import { MessageComposer } from "./message-composer";
import { useElementHeight } from "../lib/use-element-height";
import { MessageThread } from "./message-thread";
import { PendingActionBar } from "./pending-action-bar";
import { NewChatHero } from "./new-chat-hero";
import { VoiceSessionBar } from "./voice-session-bar";

export type AssistantConversationVariant = "page" | "panel";

const WIDTHS: Record<
  AssistantConversationVariant,
  {
    thread: string;
    /** The thread's bottom room while the taller voice bar sits over it. */
    threadDuringVoice: string;
    scrollButton: string;
    bar: string;
    starterColumns: 2 | 4;
  }
> = {
  page: {
    // One 660px column; the bar is 732px — wider than the column — so no message text
    // peeks out past its rounded corners as the thread scrolls under it.
    thread: "mx-auto w-full max-w-[692px] px-4 pt-8 pb-36",
    threadDuringVoice: "pb-80",
    scrollButton: "bottom-36",
    bar: "mx-auto w-full max-w-[764px] px-4 pb-10",
    starterColumns: 4,
  },
  panel: {
    thread: "w-full px-4 pt-6 pb-32",
    threadDuringVoice: "pb-72",
    scrollButton: "bottom-32",
    bar: "w-full px-3 pb-4",
    starterColumns: 2,
  },
};

export function AssistantConversation({
  conversationUuid,
  onConversationChange,
  onNewChat,
  variant = "page",
  layoutGroup,
  visible = true,
  agent,
  className,
}: {
  /** `null` — a thread not started yet (the greeting screen). */
  conversationUuid: string | null;
  /** The first message of a new thread created it — the host records the uuid. */
  onConversationChange: (conversationUuid: string) => void;
  /** Leave a thread that cannot be shown for the greeting screen (the host clears its uuid). */
  onNewChat: () => void;
  variant?: AssistantConversationVariant;
  /** Shared-layout key: the composer morphs between the greeting screen and the thread. */
  layoutGroup: string;
  /**
   * The host hides it without unmounting (the side panel slides off-screen when
   * closed): a voice call must not go on out of sight, so hiding hangs up.
   */
  visible?: boolean;
  /**
   * A new thread starts as this custom agent (an existing thread keeps its own). Agent
   * conversations cannot be continued by voice yet, so there is no voice button.
   */
  agent?: { uuid: string; name: string } | null;
  className?: string;
}) {
  // An open thread with an agent — from `agent` on the conversation.
  const conversation = useDeepConversationQuery(conversationUuid);
  const voiceAllowed = !agent && !conversation.data?.agent;
  const widths = WIDTHS[variant];
  const [approvalBox, setApprovalBox] = useState<HTMLDivElement | null>(null);
  // A message between Send and the backend having it: shown in the thread at once. For a
  // new thread the screen is already the thread (bar docked, bubble + dots) during that trip.
  const [pendingSend, setPendingSend] = useState<PendingMessage | null>(null);
  const previousUuid = useRef(conversationUuid);
  useEffect(() => {
    // null → the new thread's uuid is the pending message landing: keep it until the
    // thread's history shows the message (MessageThread hides it then). Any other move
    // — another thread, back to a new one — ends the optimistic state.
    if (previousUuid.current !== null) setPendingSend(null);
    previousUuid.current = conversationUuid;
  }, [conversationUuid]);
  // A live call with the agent — it may start the thread (from the greeting screen); its
  // transcript fills the thread while the voice bar stands in for the composer.
  const voice = useVoiceSession({ onConversationStarted: onConversationChange });
  const inCall = voice.phase !== "idle";
  const startVoice = () => void voice.start(conversationUuid);
  // Another thread opened mid-call (history, New): the call belongs to the old one.
  // Only on a change of the open thread — the call's own new thread arrives in the URL
  // a render after the call knows it, and must not hang up on itself.
  const callConversationRef = useRef(voice.conversationUuid);
  callConversationRef.current = voice.conversationUuid;
  const { stop: stopVoice } = voice;
  useEffect(() => {
    const callConversation = callConversationRef.current;
    if (callConversation && callConversation !== conversationUuid) stopVoice();
    // Runs when the open thread changes, not when the call's does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationUuid]);
  useEffect(() => {
    if (!visible) stopVoice();
  }, [visible, stopVoice]);

  const showThread = conversationUuid !== null || pendingSend !== null || inCall;
  // The same query (and cache entry) `MessageThread` reads — no second request. A 404 is
  // final (4xx are never retried): another user's thread.
  const history = useDeepMessagesHistoryQuery(conversationUuid, null);
  const unavailable =
    conversationUuid !== null && history.isError && isNotFoundError(history.error);
  const approvalInset = useElementHeight(approvalBox);

  if (unavailable) {
    return (
      <ConversationUnavailable
        onNewChat={onNewChat}
        compact={variant === "panel"}
        className={className}
      />
    );
  }

  if (!showThread) {
    return (
      <NewChatHero
        compact={variant === "panel"}
        layoutGroup={layoutGroup}
        starterColumns={widths.starterColumns}
        onConversationStarted={onConversationChange}
        onMessagePending={setPendingSend}
        onStartVoice={voiceAllowed ? startVoice : undefined}
        voiceStarting={voice.phase === "starting"}
        agent={agent}
        className={className}
      />
    );
  }

  return (
    // Figma 4661:89389: the thread is the only scroller and spans the full width (scrollbar
    // at the right edge, column centred inside). The bar floats over its bottom on a backdrop
    // that runs from transparent to the surface right at the input's top edge, so messages
    // dissolve all the way down to the input instead of meeting a hard line.
    <div className={cn("relative flex min-h-0 flex-1 flex-col overflow-hidden", className)}>
      <MessageThread
        conversationUuid={conversationUuid}
        pendingMessage={pendingSend}
        contentClassName={cn(widths.thread, inCall && widths.threadDuringVoice)}
        scrollButtonClassName={widths.scrollButton}
        bottomInset={approvalInset}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[linear-gradient(to_bottom,transparent,var(--color-surface)_24px)] pt-6">
        <div className={cn("pointer-events-auto", widths.bar)}>
          {conversationUuid && (
            <div ref={setApprovalBox}>
              <PendingActionBar conversationUuid={conversationUuid} className="pb-2" />
            </div>
          )}
          {inCall ? (
            <VoiceSessionBar session={voice} compact={variant === "panel"} />
          ) : (
            <MessageComposer
              // The panel is too narrow for the one-row bar: its text field ends up a
              // few characters wide and the placeholder wraps. Text on top, tools under it.
              layout={variant === "panel" ? "stacked" : "inline"}
              layoutGroup={layoutGroup}
              conversationUuid={conversationUuid}
              onConversationStarted={onConversationChange}
              awaitingStart={conversationUuid === null}
              onMessagePending={setPendingSend}
              onStartVoice={voiceAllowed ? startVoice : undefined}
              agentUuid={agent?.uuid}
            />
          )}
        </div>
      </div>
    </div>
  );
}
