"use client";

import { cn } from "@/shared/lib/cn";
import { IconXClose } from "@/shared/ui/icons";

import { useSupportChatStore } from "../model/support-chat-store";

/** The panel's close (×) — on the home hero it sits on the brand fill, elsewhere on the surface. */
export function SupportCloseButton({ tone = "surface" }: { tone?: "surface" | "onPrimary" }) {
  const close = useSupportChatStore((s) => s.close);
  return (
    <button
      type="button"
      onClick={close}
      aria-label="Close support chat"
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none",
        tone === "onPrimary"
          ? "text-primary-foreground hover:bg-primary-foreground/15 focus-visible:ring-primary-foreground/60"
          : "text-label-secondary hover:bg-surface-secondary hover:text-label focus-visible:ring-ring/50",
      )}
    >
      <IconXClose className="size-5" aria-hidden />
    </button>
  );
}
