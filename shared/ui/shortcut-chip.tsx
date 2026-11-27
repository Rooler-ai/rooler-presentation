"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export interface ShortcutChipProps {
  /** The chord, written the way the user reads it — e.g. `⌘ K`. */
  children: ReactNode;
  className?: string;
}

/**
 * Keyboard-shortcut chip of the top bar (Figma "Component 14", 2858:49965 /
 * 4047:87384) — 28px tall, 6px of side padding, on the secondary surface.
 *
 * One component because the bar carries two of these (search ⌘K, Create new
 * ⌘J) and they are the same Figma component: drifting by a couple of pixels is
 * exactly what a reader notices when they sit a few centimetres apart.
 */
export function ShortcutChip({ children, className }: ShortcutChipProps) {
  return (
    <kbd
      className={cn(
        "flex h-7 shrink-0 items-center rounded-lg border border-line bg-surface-secondary px-1.5 text-xs/5 font-medium text-label-secondary",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
