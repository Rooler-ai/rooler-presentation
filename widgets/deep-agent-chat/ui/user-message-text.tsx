"use client";

/**
 * The text of a user's message — a long prompt (a pasted brief, a task list)
 * would otherwise push the reply off the screen. Past `COLLAPSED_LINES` lines
 * the text ends in "…" and an "Expand message" button opens the rest; a
 * message that fits shows no button. Copy and Edit always work on the whole
 * text — the clamp is visual only.
 */
import { useLayoutEffect, useState } from "react";

import { MessageResponse } from "@/shared/ui/components/ai-elements/message";
import { cn } from "@/shared/lib/cn";
import { IconChevronDown } from "@/shared/ui/icons";

/** Lines shown before the fold — about a paragraph and a half at the bubble's 20px line height. */
export const COLLAPSED_LINES = 8;

/** `-webkit-line-clamp` counts the lines of nested paragraphs and list items too. */
const CLAMP_STYLE = {
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: COLLAPSED_LINES,
  overflow: "hidden",
} as const;

export function UserMessageText({ children }: { children: string }) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);

  // Whether the clamp cut anything, re-measured when the bubble's width changes
  // (a narrower panel wraps more lines).
  useLayoutEffect(() => {
    if (!element || expanded) return;
    const measure = () => setClipped(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, expanded]);

  const showButton = clipped || expanded;

  return (
    <>
      <div ref={setElement} style={expanded ? undefined : CLAMP_STYLE}>
        <MessageResponse>{children}</MessageResponse>
      </div>
      {showButton && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className={cn(
            "flex items-center gap-1 self-end rounded-md text-xs/4 font-medium text-primary outline-none transition-colors",
            "hover:text-primary/80 focus-visible:ring-2 focus-visible:ring-primary/40",
          )}
        >
          {expanded ? "Collapse message" : "Expand message"}
          <IconChevronDown
            className={cn("size-3.5 transition-transform", expanded && "rotate-180")}
          />
        </button>
      )}
    </>
  );
}
