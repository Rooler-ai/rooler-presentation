import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { SAFETY_TONE_CLASSES, type SafetyTone } from "../model/tone";

/**
 * The Safety status chip. `md` is the boards' 22px pill, `sm` the 20px track /
 * scope chip, `lg` the 24px one of the claim page. Colour comes from `tone`;
 * leave it out when the caller sets colours itself (`className`).
 */
export function SafetyPill({
  tone,
  size = "md",
  dot = false,
  className,
  children,
}: {
  tone?: SafetyTone;
  size?: "sm" | "md" | "lg";
  /** A 6px dot in the tone's colour before the text. */
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full font-medium whitespace-nowrap",
        size === "sm" && "h-5 px-2 text-[11px]/4",
        size === "md" && "h-[22px] px-2.5 text-xs/4",
        size === "lg" && "h-6 px-2.5 text-xs",
        dot && "gap-1.5",
        tone ? SAFETY_TONE_CLASSES[tone].pill : null,
        className,
      )}
    >
      {dot && tone ? (
        <span aria-hidden className={cn("size-1.5 rounded-full", SAFETY_TONE_CLASSES[tone].dot)} />
      ) : null}
      {children}
    </span>
  );
}

/** An 8px status dot in the tone's colour. */
export function SafetyToneDot({ tone, className }: { tone: SafetyTone; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("size-2 shrink-0 rounded-full", SAFETY_TONE_CLASSES[tone].dot, className)}
    />
  );
}
