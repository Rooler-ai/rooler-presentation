"use client";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { IconFileSearch01, IconMessagePlusSquare } from "@/shared/ui/icons";

/**
 * What a thread shows when its history answers 404: conversations are
 * owner-only, so a `?c=` link from a colleague has nothing to render — and a
 * spinner or an empty thread would look broken. (A thread of a company the chat
 * is not reading still opens — backend e1bffee6 — so the company is never the
 * reason here.)
 */
export function ConversationUnavailable({
  onNewChat,
  compact,
  className,
}: {
  onNewChat: () => void;
  /** The side panel's narrower column. */
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-6 px-6 py-12 text-center",
        className,
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-full bg-surface-secondary text-label-secondary">
        <IconFileSearch01 className="size-7" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h2 className={cn("font-semibold text-label", compact ? "text-lg" : "text-xl")}>
          This conversation is not available
        </h2>
        <p className="max-w-md text-sm text-label-secondary">It belongs to another user.</p>
      </div>
      <Button onClick={onNewChat}>
        <IconMessagePlusSquare aria-hidden="true" />
        Start new chat
      </Button>
    </div>
  );
}
