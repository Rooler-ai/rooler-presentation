"use client";

/**
 * Conversation history as a right-hand sidebar of the AI chat page (Figma
 * 4708:94006): a 48px header with "History" (the page's history button docks at
 * its right end, instead of a close button), then the shared
 * `ConversationList` (New chat, search, pinned first, row menus).
 *
 * An in-flow column that pushes the chat aside on `SIDE_PANEL_SPRING`. The page
 * opens it while the pointer is on its history button or in the panel's column
 * (a peek) and keeps it open once the button is clicked (pinned).
 *
 * Pinned, its left edge is a resize handle (drag, or arrow keys when focused;
 * double-click resets). A peek is not resizable: it opens and closes with the
 * pointer, so a drag on its edge would fight the hover. The width is the
 * page's state, remembered per browser.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { cn } from "@/shared/lib/cn";
import { SIDE_PANEL_SPRING } from "@/shared/ui";
import {
  HISTORY_WIDTH_DEFAULT,
  HISTORY_WIDTH_MAX,
  HISTORY_WIDTH_MIN,
  HISTORY_WIDTH_STEP,
  clampHistoryWidth,
  widthFromDrag,
} from "../lib/history-width";
import { ConversationList } from "./conversation-list";

interface HistorySidebarProps {
  open: boolean;
  /** Land in place instead of sliding — the pinned state being restored on page open. */
  instant?: boolean;
  /** Pinned (not a hover peek) — only then the left edge resizes the column. */
  resizable: boolean;
  /** Current width in px (clamped by the page). */
  width: number;
  /** Live width while dragging — no persistence. */
  onWidthChange: (width: number) => void;
  /** The drag / key press is over: remember this width. */
  onWidthCommit: (width: number) => void;
  onNewChat: () => void;
  activeConversationUuid: string | null;
  onSelect: (conversationUuid: string | null) => void;
}

function Panel({
  width,
  onNewChat,
  activeConversationUuid,
  onSelect,
}: Pick<HistorySidebarProps, "width" | "onNewChat" | "activeConversationUuid" | "onSelect">) {
  return (
    <div className="flex h-full flex-col bg-surface" style={{ width }}>
      {/* The right end of the header is where the page's history button docks when the
          panel is out (it replaces a close button) — keep it clear. */}
      <div className="flex h-12 shrink-0 items-center border-b border-line pr-[104px] pl-4">
        <h2 className="flex-1 text-sm/[22px] font-medium text-label-secondary">History</h2>
      </div>
      <ConversationList
        className="min-h-0 flex-1"
        activeConversationUuid={activeConversationUuid}
        onNewChat={onNewChat}
        onSelect={onSelect}
      />
    </div>
  );
}

/** The column's left edge: a pointer-captured drag plus a keyboard separator. */
function ResizeHandle({
  width,
  onWidthChange,
  onWidthCommit,
  onResizingChange,
}: Pick<HistorySidebarProps, "width" | "onWidthChange" | "onWidthCommit"> & {
  onResizingChange: (resizing: boolean) => void;
}) {
  const drag = useRef<{ startX: number; startWidth: number; last: number } | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startWidth: width, last: width };
    onResizingChange(true);
    document.body.style.userSelect = "none";
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    state.last = widthFromDrag(state.startWidth, state.startX, event.clientX);
    onWidthChange(state.last);
  };
  const endDrag = () => {
    const state = drag.current;
    if (!state) return;
    drag.current = null;
    document.body.style.userSelect = "";
    onResizingChange(false);
    onWidthCommit(state.last);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // The column grows to the left, so ← widens it and → narrows it.
    const delta =
      event.key === "ArrowLeft"
        ? HISTORY_WIDTH_STEP
        : event.key === "ArrowRight"
          ? -HISTORY_WIDTH_STEP
          : 0;
    if (delta === 0) return;
    event.preventDefault();
    onWidthCommit(clampHistoryWidth(width + delta));
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize history"
      aria-valuenow={width}
      aria-valuemin={HISTORY_WIDTH_MIN}
      aria-valuemax={HISTORY_WIDTH_MAX}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={onKeyDown}
      onDoubleClick={() => onWidthCommit(HISTORY_WIDTH_DEFAULT)}
      className={cn(
        "absolute inset-y-0 left-0 z-10 w-1 cursor-ew-resize outline-none transition-colors",
        "hover:bg-primary/20 focus-visible:bg-primary/30 active:bg-primary/30",
      )}
    />
  );
}

export function HistorySidebar({
  open,
  instant = false,
  resizable,
  width,
  onWidthChange,
  onWidthCommit,
  onNewChat,
  activeConversationUuid,
  onSelect,
}: HistorySidebarProps) {
  const reduceMotion = useReducedMotion();
  // While dragging the column follows the pointer 1:1 — no spring lag.
  const [resizing, setResizing] = useState(false);
  // The column's width is one motion value driven here, not `animate={{ width }}`
  // with a transition swapped to instant during a drag: that swap left the next
  // open/close without its spring. Opening, closing and a keyboard / double-click
  // resize spring; a drag (and the restored pin, and reduced motion) jumps.
  const target = open ? width : 0;
  const columnWidth = useMotionValue(target);
  useEffect(() => {
    if (resizing || instant || reduceMotion) {
      columnWidth.jump(target);
      return;
    }
    const controls = animate(columnWidth, target, SIDE_PANEL_SPRING);
    return () => controls.stop();
  }, [columnWidth, target, resizing, instant, reduceMotion]);
  return (
    <motion.aside
      aria-label="Conversation history"
      aria-hidden={!open}
      inert={!open}
      className="relative h-full shrink-0 overflow-hidden border-l border-line bg-surface"
      style={{ width: columnWidth, borderLeftWidth: open ? 1 : 0 }}
    >
      {open && resizable ? (
        <ResizeHandle
          width={width}
          onWidthChange={onWidthChange}
          onWidthCommit={onWidthCommit}
          onResizingChange={setResizing}
        />
      ) : null}
      <Panel
        width={width}
        onNewChat={onNewChat}
        activeConversationUuid={activeConversationUuid}
        onSelect={onSelect}
      />
    </motion.aside>
  );
}
