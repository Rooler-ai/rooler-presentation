"use client";

/**
 * The new-thread screen (Figma 4661:90064): the composer and the starter chips
 * (four, for the person's role — `useChatStarters`) fade in first, fast, so the input is usable at once; only when they are fully
 * in does the greeting rise on a soft spring — all over the drifting glow.
 * Sending the first message turns the page into the thread.
 *
 * The greeting and the composer are centred between two equal rooms; the "Needs
 * attention" card lives at the top of the lower room, not in the centred column.
 * Its list arrives after the screen does, and a card inside the column would push
 * the greeting and the input up the moment it lands — in the room it only fills
 * space that was empty, and nothing above it moves.
 */
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, type Transition } from "motion/react";

import { useDeepAgentScope } from "@/features/deep-agent";
import { cn } from "@/shared/lib/cn";
import { companySelection } from "@/shared/tenancy";
import { LazyBoundary } from "@/shared/ui/error-boundary";
import { RileyBadge } from "@/shared/ui/icons";

import { selectedIds } from "../lib/chat-scope-pick";
import { useChatStarters } from "../lib/use-chat-starters";
import { AmbientGlow } from "./ambient-glow";
import { useDeepAgentSidebar } from "./deep-agent-sidebar";
import { NeedsAttention } from "./needs-attention";
import type { PendingMessage } from "../lib/bubble-attachment";
import { MessageComposer, type MessageComposerHandle } from "./message-composer";

/** The page's shared-layout key — the thread's composer uses the same, so the bar morphs. */
export const PAGE_COMPOSER_LAYOUT_GROUP = "ai-page-composer";
/** The side panel's. Distinct from the page's: both surfaces mount in one app. */
export const PANEL_COMPOSER_LAYOUT_GROUP = "ai-panel-composer";

/** The interactive block goes first: a quick plain fade, no movement. */
const BLOCK_FADE_SECONDS = 0.25;
const BLOCK: Transition = { duration: BLOCK_FADE_SECONDS, ease: "easeOut" };
/** The greeting starts only once the block is fully in: a spring with a gentle overshoot. */
const GREETING: Transition = {
  type: "spring",
  visualDuration: 0.65,
  bounce: 0.25,
  delay: BLOCK_FADE_SECONDS,
};

export function NewChatHero({
  onConversationStarted,
  onMessagePending,
  layoutGroup = PAGE_COMPOSER_LAYOUT_GROUP,
  compact = false,
  starterColumns = 4,
  onStartVoice,
  voiceStarting,
  agent,
  className,
}: {
  onConversationStarted: (conversationUuid: string) => void;
  onMessagePending: (message: PendingMessage | null) => void;
  layoutGroup?: string;
  /** The side panel's size (Figma 3152:42727): a 24px greeting over a 378px column. */
  compact?: boolean;
  starterColumns?: 2 | 4;
  /** The composer's mic button — a voice call that starts a new thread. */
  onStartVoice?: () => void;
  voiceStarting?: boolean;
  /**
   * A new thread with a custom agent: its name in the greeting, no Rooler starter
   * chips or "Needs attention" (they are the Rooler assistant's).
   */
  agent?: { uuid: string; name: string } | null;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  // The panel's card folds; in the floating window it starts folded (it is short).
  const { panelView } = useDeepAgentSidebar();
  const starters = useChatStarters();
  const scope = useDeepAgentScope();
  const composer = useRef<MessageComposerHandle>(null);
  // A tapped "Needs attention" row's prompt waits one render when the chat had to be
  // widened to the row's company first, so the request carries the widened header.
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  useEffect(() => {
    if (queuedPrompt === null) return;
    composer.current?.send(queuedPrompt);
    setQueuedPrompt(null);
  }, [queuedPrompt]);

  const pickAttention = (prompt: string, companyUuid: string | null) => {
    if (companyUuid && scope.companies) {
      const ids = selectedIds(scope.selection, scope.companies);
      if (!ids.has(companyUuid.toLowerCase())) {
        scope.setSelection(companySelection([...ids, companyUuid]));
      }
    }
    setQueuedPrompt(prompt);
  };

  const greeting = reduceMotion
    ? {}
    : { initial: { opacity: 0, y: 40 }, animate: { opacity: 1, y: 0 }, transition: GREETING };
  const block = reduceMotion
    ? {}
    : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: BLOCK };
  // The panel's column fills the panel (the docked one is resizable, 420–800px):
  // the composer and "Needs attention" grow with it. The page keeps its 880px column.
  const column = cn("relative mx-auto w-full", !compact && "max-w-[880px]");

  return (
    <div
      className={cn(
        "relative flex flex-1 flex-col overflow-y-auto px-4",
        compact && panelView === "floating" ? "py-5" : "py-10",
        className,
      )}
    >
      <AmbientGlow />
      {/* The upper room. */}
      <div className="flex-1" aria-hidden="true" />
      <div className={cn(column, "flex flex-col", compact ? "gap-6" : "gap-14")}>
        <motion.div {...greeting} className="flex flex-col items-center gap-5">
          {/* Riley's own greeting carries its badge; a custom agent's does not. */}
          {!agent && (
            <RileyBadge className={compact ? "size-11 rounded-xl" : "size-14 rounded-2xl"} />
          )}
          <h1
            className={cn(
              "text-center font-medium text-label",
              compact ? "text-2xl/8" : "text-3xl sm:text-[40px]/[48px]",
            )}
          >
            {agent ? `Chat with ${agent.name}` : "What help do you need?"}
          </h1>
        </motion.div>
        <motion.div {...block}>
          <MessageComposer
            ref={composer}
            layout="stacked"
            layoutGroup={layoutGroup}
            autoFocus
            conversationUuid={null}
            onConversationStarted={onConversationStarted}
            onMessagePending={onMessagePending}
            agentUuid={agent?.uuid}
            starters={agent ? undefined : starters}
            starterColumns={starterColumns}
            onStartVoice={onStartVoice}
            voiceStarting={voiceStarting}
          />
        </motion.div>
      </div>
      {/* The lower room — the card takes its top; the rest stays empty. */}
      <div className="flex-1">
        {!agent && (
          <div className={cn(column, "pt-3")}>
            <LazyBoundary name="ai-needs-attention">
              <NeedsAttention
                // A change of view starts the card in that view's own state.
                key={compact ? panelView : "page"}
                onPick={pickAttention}
                collapsible={compact}
                defaultCollapsed={panelView === "floating"}
              />
            </LazyBoundary>
          </div>
        )}
      </div>
    </div>
  );
}
