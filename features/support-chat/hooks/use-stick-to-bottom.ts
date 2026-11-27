"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import type { SupportMessage } from "@/shared/lib/posthog";

/** Closer to the end than this and the reader counts as "at the bottom". */
const NEAR_BOTTOM_PX = 48;

/**
 * Replies in `messages` after the first `seenCount` that the customer did not
 * write — what the "New message" pill counts. Pure, for tests.
 */
export const countRepliesAfter = (messages: readonly SupportMessage[], seenCount: number): number =>
  messages.slice(seenCount).filter((message) => message.author_type !== "customer").length;

/**
 * A thread that follows the conversation the way a messenger does: it opens on
 * the newest message and stays there as replies come in — but a reader who has
 * scrolled up into the history is left where they are, and told how many
 * replies are waiting below (`unseen`). Their own message always brings them
 * back down.
 *
 * `threadKey` names the conversation; a change of it is a fresh start.
 */
export function useStickToBottom(threadKey: string | null, messages: readonly SupportMessage[]) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const last = useRef({ key: threadKey, count: 0 });
  /** Where the reader left the bottom: the thread and how many messages it had then. */
  const [leftAt, setLeftAt] = useState<{ key: string | null; count: number } | null>(null);

  const pin = useCallback(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  // Before paint, so a new message never shows half-scrolled.
  useLayoutEffect(() => {
    const previous = last.current;
    last.current = { key: threadKey, count: messages.length };
    if (previous.key !== threadKey || previous.count === 0) {
      atBottom.current = true;
      pin();
      return;
    }
    const mine = messages.length > previous.count && messages.at(-1)?.author_type === "customer";
    // The scroll this causes is what clears `leftAt` (see `onScroll`).
    if (atBottom.current || mine) pin();
  }, [threadKey, messages, pin]);

  // The box changes size without a new message too — the composer grows a line, the
  // on-screen keyboard opens. A reader at the bottom stays there.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (atBottom.current) pin();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [pin]);

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nowAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (nowAtBottom === atBottom.current) return;
    atBottom.current = nowAtBottom;
    setLeftAt(nowAtBottom ? null : last.current);
  }, []);

  const jumpToBottom = useCallback((smooth: boolean) => {
    const el = scrollRef.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const unseen = leftAt && leftAt.key === threadKey ? countRepliesAfter(messages, leftAt.count) : 0;

  return { scrollRef, onScroll, jumpToBottom, unseen };
}
