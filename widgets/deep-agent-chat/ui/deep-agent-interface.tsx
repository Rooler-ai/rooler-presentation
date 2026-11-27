"use client";

/**
 * The AI chat as a panel (Figma 3152:42727): docked at the right (480px) or a small
 * floating window in the corner (`deep-agent-sidebar.tsx`), with a header — close,
 * the Riley logo, History, New, and the view menu (Sidebar / Floating / Fullscreen)
 * — over the same `AssistantConversation` body the full page shows. History opens as a layer over the body (the panel has
 * no room for the page's 256px column). The floating launcher (Figma 3152:42389)
 * opens it; opening it closes the messaging panel and the other way round
 * (`widgets/tenant-shell`'s `ExclusiveRightPanels`). Not shown on the full page —
 * two of the same chat on one screen would just be two inputs into the same threads.
 */
import * as React from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  DeepAgentRunsProvider,
  DeepAgentScopeProvider,
  useDeepAttentionQuery,
  useDeepModelsQuery,
} from "@/features/deep-agent";
import { useAiInboxRealtime } from "@/features/ai-autonomy";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SIDE_PANEL_SPRING } from "@/shared/ui";
import { IconClockFastForward, IconPlus, IconXClose, RileyWordmark } from "@/shared/ui/icons";
import { isAssistantPagePath } from "../lib/assistant-page-href";
import { AssistantConversation } from "./assistant-conversation";
import { ChatViewMenu } from "./chat-view-menu";
import { ConversationList } from "./conversation-list";
import {
  DeepAgentFloatingButton,
  DeepAgentSidebar,
  DeepAgentSidebarProvider,
  useDeepAgentSidebar,
} from "./deep-agent-sidebar";
import { PANEL_COMPOSER_LAYOUT_GROUP } from "./new-chat-hero";

/**
 * Mount once around the app shell: the chat's company scope (the pill's pick, shared
 * by the panel and the page), the panel's open/width state and the ONE realtime
 * subscription both surfaces read their runs from.
 */
export function DeepAgentProvider({
  enableShortcut,
  children,
}: {
  enableShortcut?: boolean;
  children: React.ReactNode;
}) {
  const canChat = useCan(PERMISSIONS.AI_CHAT);
  // Scheduled agent runs report to the inbox: the badge and a toast, wherever the person is.
  useAiInboxRealtime({ enabled: canChat });
  return (
    <DeepAgentScopeProvider>
      <WarmChatCaches />
      <DeepAgentRunsProvider enabled={canChat}>
        <DeepAgentSidebarProvider enableShortcut={enableShortcut}>
          {children}
        </DeepAgentSidebarProvider>
      </DeepAgentRunsProvider>
    </DeepAgentScopeProvider>
  );
}

/**
 * Warm the model list once per session so the composer's model pill has it on first
 * paint, and the "Needs attention" feed, so a new thread's screen has its card from the
 * first frame. Inside the scope provider: both are keyed by the chat's scope.
 */
function WarmChatCaches() {
  useDeepModelsQuery();
  useDeepAttentionQuery();
  return null;
}

/** The header's 32px square / pill buttons (Figma 3152:42606, a size down for the narrow panel). */
const HEADER_BUTTON =
  "flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface-card text-label transition-colors hover:bg-surface-secondary";

function DeepAgentInterfaceContent() {
  const {
    isMobile,
    open,
    openMobile,
    setOpen,
    setOpenMobile,
    panelView,
    showIn,
    conversationUuid,
    setConversationUuid,
  } = useDeepAgentSidebar();
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const onAssistantPage = isAssistantPagePath(usePathname());

  const close = () => (isMobile ? setOpenMobile(false) : setOpen(false));
  const pick = (uuid: string | null) => {
    setConversationUuid(uuid);
    setHistoryOpen(false);
  };

  if (onAssistantPage) return null;

  return (
    <>
      <DeepAgentFloatingButton />
      <DeepAgentSidebar>
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Close"
              onClick={close}
              className={cn(HEADER_BUTTON, "w-8")}
            >
              <IconXClose className="size-4" />
            </button>
            <h2 className="flex min-w-0 items-center gap-2 text-label">
              {/* The full Riley wordmark alone — it already starts with the R of the mark. */}
              <RileyWordmark className="h-5" />
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-pressed={historyOpen}
              onClick={() => setHistoryOpen((open) => !open)}
              className={cn(HEADER_BUTTON, "px-2.5", historyOpen && "bg-surface-secondary")}
            >
              <IconClockFastForward className="size-4" />
              <span className="text-sm/5 font-medium">History</span>
            </button>
            <button
              type="button"
              aria-label="New chat"
              onClick={() => pick(null)}
              className={cn(HEADER_BUTTON, "w-8")}
            >
              <IconPlus className="size-4" />
            </button>
            {/* One view on a phone (the sheet) — nothing to choose there. */}
            {!isMobile && (
              <ChatViewMenu
                view={panelView}
                onViewChange={showIn}
                className={cn(HEADER_BUTTON, "w-8")}
                iconClassName="size-4"
              />
            )}
          </div>
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <AssistantConversation
            conversationUuid={conversationUuid}
            onConversationChange={setConversationUuid}
            onNewChat={() => pick(null)}
            variant="panel"
            layoutGroup={PANEL_COMPOSER_LAYOUT_GROUP}
            visible={isMobile ? openMobile : open}
          />
          {/* History lies over the body: the same list as the page's column, with the
              panel's New chat in it; picking a thread (or New chat) closes it. It slides
              in from the right edge on the page's history spring, so the two frames
              move alike. */}
          <AnimatePresence initial={false}>
            {historyOpen && (
              <motion.div
                key="history"
                className="absolute inset-0 z-10 flex flex-col bg-surface"
                initial={reduceMotion ? { opacity: 0 } : { x: "100%" }}
                animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { x: "100%" }}
                transition={reduceMotion ? { duration: 0.15 } : SIDE_PANEL_SPRING}
              >
                <ConversationList
                  className="min-h-0 flex-1"
                  activeConversationUuid={conversationUuid}
                  onNewChat={() => pick(null)}
                  onSelect={pick}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DeepAgentSidebar>
    </>
  );
}

export function DeepAgentInterface() {
  return <DeepAgentInterfaceContent />;
}
