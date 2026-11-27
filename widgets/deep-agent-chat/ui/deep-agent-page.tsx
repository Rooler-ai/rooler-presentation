"use client";

/**
 * The AI chat as a page (Figma 4646:88499). A new thread is the centred
 * greeting + composer + starter cards over the drifting glow; an open thread
 * is the message list with the composer under it. Conversation history is a
 * right-hand sidebar toggled from the top-right corner (remembered per
 * browser). The thread lives in the URL (`?c=`) so it can be linked and
 * survives a reload.
 *
 * The body is `AssistantConversation`, the same as the side panel's, and the
 * runs come from the same `DeepAgentRunsProvider` — a reply that started
 * streaming in the panel keeps streaming here.
 */
import { useEffect, useRef, useState } from "react";
import { useRememberedValue, useUrlParam } from "@/shared/hooks";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/shared/lib/cn";
import { INSTANT, SIDE_PANEL_SPRING } from "@/shared/ui";
import { IconLayoutLeft, IconLayoutLeftFilled } from "@/shared/ui/icons";
import { ASSISTANT_CONVERSATION_PARAM } from "../lib/assistant-page-href";
import { AssistantConversation } from "./assistant-conversation";
import { ChatViewMenu } from "./chat-view-menu";
import { useDeepAgentSidebar } from "./deep-agent-sidebar";
import { HISTORY_WIDTH_KEY, clampHistoryWidth, parseHistoryWidth } from "../lib/history-width";
import { HistorySidebar } from "./history-sidebar";
import { PAGE_COMPOSER_LAYOUT_GROUP } from "./new-chat-hero";

const HISTORY_OPEN_KEY = "ai-chat:history-open";

/** Portals the panel opens (a row's "…" menu, the delete confirmation). */
const PANEL_PORTALS = '[role="menu"], [role="dialog"], [role="alertdialog"]';

const within = (rect: DOMRect, x: number, y: number) =>
  x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

export function DeepAgentPage() {
  const [conversationUuid, setConversationUuid] = useUrlParam(ASSISTANT_CONVERSATION_PARAM, {
    native: true,
  });
  // History (Figma 4708:93676): the corner button PEEKS it on hover and PINS it on click
  // (remembered per browser) — the same column that pushes the chat aside either way.
  // `read`/`write` are stable; the returned object is not — depend on the functions.
  const { read, write } = useRememberedValue(HISTORY_OPEN_KEY);
  const [pinned, setPinned] = useState(false);
  // Read after mount so the server render and the first client render agree (closed).
  // That first flip to "pinned" is a restore, not an opening: it lands without the
  // slide (`restoring` holds for exactly the render that applies it), while every
  // later pin, unpin and peek keeps the spring.
  const [restoring, setRestoring] = useState(false);
  useEffect(() => {
    if (read() === "1") {
      setRestoring(true);
      setPinned(true);
    }
  }, [read]);
  useEffect(() => {
    if (restoring) setRestoring(false);
  }, [restoring]);
  // The column's width — dragged by its left edge, remembered per browser like
  // the pin. Restored after mount for the same reason (server render = default).
  const widthMemory = useRememberedValue(HISTORY_WIDTH_KEY);
  const readWidth = widthMemory.read;
  const writeWidth = widthMemory.write;
  const [historyWidth, setHistoryWidth] = useState(() => parseHistoryWidth(null));
  useEffect(() => {
    setHistoryWidth(parseHistoryWidth(readWidth()));
  }, [readWidth]);
  const commitHistoryWidth = (width: number) => {
    const next = clampHistoryWidth(width);
    setHistoryWidth(next);
    writeWidth(String(next));
  };
  const [peek, setPeek] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  /**
   * The peek follows where the pointer IS, not enter/leave events: the panel grows and
   * shrinks under a still pointer and the button settles 10px up or down with it, and
   * each of those moves fires enter/leave on its own — the panel flickered, and closed
   * when the pointer ran off the window's right edge (the panel sits against it).
   *
   * So on every pointer move: over the button opens it; while it is out, anywhere in its
   * full-width column at the right edge keeps it (not its animating box); elsewhere
   * closes it. Outside the window there are no moves, so it simply stays. A row's menu
   * or the delete confirmation (portals, drawn outside the column) do not close it.
   */
  useEffect(() => {
    if (pinned) return;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const root = rootRef.current;
      const button = buttonRef.current;
      if (!root || !button) return;
      const { clientX: x, clientY: y } = event;
      if (within(button.getBoundingClientRect(), x, y)) {
        setPeek(true);
        return;
      }
      if (event.target instanceof Element && event.target.closest(PANEL_PORTALS)) return;
      const bounds = root.getBoundingClientRect();
      const column = new DOMRect(
        bounds.right - historyWidth,
        bounds.top,
        historyWidth,
        bounds.height,
      );
      if (!within(column, x, y)) setPeek(false);
    };
    document.addEventListener("pointermove", onMove);
    return () => document.removeEventListener("pointermove", onMove);
  }, [pinned, historyWidth]);
  const setHistoryPinned = (next: boolean, byPointer: boolean) => {
    // Pinning from a peek: the panel is already out and just stays. Unpinning with the
    // pointer (it is on the button) turns it back into a peek that closes once the pointer
    // leaves; unpinning from the keyboard closes it.
    setPeek(!next && byPointer);
    setPinned(next);
    write(next ? "1" : null);
  };
  const historyOut = pinned || peek;
  const reduceMotion = useReducedMotion();
  // The page is the chat's fullscreen view; the menu leads back to the panel's two.
  const { isMobile, showIn } = useDeepAgentSidebar();

  return (
    <div ref={rootRef} className="relative flex h-full min-h-0 flex-1 overflow-hidden">
      <div className="flex h-full min-h-0 flex-1 overflow-hidden bg-surface">
        <section className="relative flex min-w-0 flex-1 flex-col">
          <AssistantConversation
            conversationUuid={conversationUuid}
            onConversationChange={setConversationUuid}
            onNewChat={() => setConversationUuid(null)}
            variant="page"
            layoutGroup={PAGE_COMPOSER_LAYOUT_GROUP}
          />
        </section>

        <HistorySidebar
          open={pinned || peek}
          instant={restoring}
          resizable={pinned}
          width={historyWidth}
          onWidthChange={setHistoryWidth}
          onWidthCommit={commitHistoryWidth}
          onNewChat={() => setConversationUuid(null)}
          activeConversationUuid={conversationUuid}
          onSelect={setConversationUuid}
        />
      </div>
      {/* The history button (Figma 4708:93676). It never moves sideways: a panel that
          slides in or docks takes it into its header, in place of a close button — only a
          short vertical settle so it sits centred in the 48px header row. It is above the
          panel, so it stays clickable (pin / unpin) while the panel is out. */}
      <motion.div
        className="absolute right-4 z-30 flex items-center gap-2"
        initial={false}
        animate={{ top: historyOut ? 6 : 16 }}
        transition={reduceMotion || restoring ? INSTANT : SIDE_PANEL_SPRING}
      >
        {/* The view menu rides with the history button: left of it on the chat, and
            in the history panel's header beside it when the panel is out. */}
        {!isMobile && (
          <ChatViewMenu
            view="fullscreen"
            onViewChange={(view) => showIn(view, conversationUuid)}
            className={cn(
              "flex size-9 cursor-pointer items-center justify-center rounded-xl border text-label transition-colors",
              historyOut
                ? "border-transparent bg-surface-secondary"
                : "border-line bg-surface hover:bg-surface-secondary",
            )}
          />
        )}
        <button
          type="button"
          aria-label={pinned ? "Unpin history" : "Pin history"}
          aria-pressed={pinned}
          ref={buttonRef}
          // `detail` is the click count — 0 for Enter / Space.
          onClick={(event) => setHistoryPinned(!pinned, event.detail > 0)}
          className={cn(
            "flex size-9 items-center justify-center rounded-xl border text-label transition-colors",
            // In the panel's header: the grey fill without a border; on the chat: the
            // bordered corner button.
            historyOut
              ? "border-transparent bg-surface-secondary"
              : "border-line bg-surface hover:bg-surface-secondary",
          )}
        >
          {/* Pinned shows the filled glyph, so a click says whether it docked the panel or
              only left a hover peek. */}
          {pinned ? (
            <IconLayoutLeftFilled className="size-5" />
          ) : (
            <IconLayoutLeft className="size-5" />
          )}
        </button>
      </motion.div>
    </div>
  );
}
