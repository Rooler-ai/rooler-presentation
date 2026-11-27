"use client";

import { IconChevronLeft } from "@/shared/ui/icons";

import { useSupportChatStore } from "../model/support-chat-store";
import { SupportCloseButton } from "./support-close-button";

/**
 * The top row of a screen opened over the home — a conversation, the full
 * list: the way back, what the screen is, the ×. (The home has its own: the
 * greeting on the brand fill.)
 */
export function SupportScreenHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string | null;
}) {
  const back = useSupportChatStore((s) => s.back);
  return (
    <header className="flex items-center gap-2 border-b border-line bg-surface px-3 py-3 max-md:pt-[max(0.75rem,env(safe-area-inset-top))]">
      <button
        type="button"
        onClick={back}
        aria-label="Back"
        className="flex size-8 shrink-0 items-center justify-center rounded-lg text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <IconChevronLeft className="size-5" aria-hidden />
      </button>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-sm font-semibold text-label">{title}</h2>
        {subtitle ? <p className="truncate text-xs text-label-secondary">{subtitle}</p> : null}
      </div>
      <SupportCloseButton />
    </header>
  );
}
