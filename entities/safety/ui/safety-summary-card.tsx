import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { TruncatedText } from "@/shared/ui/truncated-text";

import { SAFETY_TONE_CLASSES, type SafetyTone } from "../model/tone";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background";

export interface SafetySummaryCardProps {
  label: string;
  /** The big figure, already formatted ("—", "$12,400", "4"). */
  value: ReactNode;
  /** 14px secondary line under the figure — two lines at most, then "…" with a tooltip. */
  sub?: ReactNode;
  /** Colour of the figure; `neutral` (default) = primary text. */
  tone?: SafetyTone;
  /** An 8px dot before the label in this tone (Compliance cards). */
  dot?: SafetyTone;
  /** Beside the label, e.g. a "Rooler estimate" pill. */
  labelAddon?: ReactNode;
  /** Makes the card a toggle button (`aria-pressed`) — a summary card that filters the board. */
  onClick?: () => void;
  /** Selected state of a filter card. */
  pressed?: boolean;
  /**
   * `md` = the boards' card (14px label, 24px figure, 14px sub); `lg` = the
   * Violations and Crashes boards' (Figma 6012:85374, 6058:89335): 16px
   * corners, 12px padding, a 14/24 label, a 28px figure and a one-line 12px
   * tertiary sub (the frames keep it on one line), no gaps.
   */
  size?: "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  md: {
    frame: "gap-1 rounded-xl px-4 py-4",
    label: "text-sm/5",
    value: "text-2xl/8",
    sub: "text-sm/5 text-label-secondary",
  },
  lg: {
    frame: "rounded-2xl p-3",
    label: "text-sm/6 font-medium",
    value: "text-[28px]/10",
    sub: "text-xs/5 font-medium text-label-tertiary",
  },
} as const;

/**
 * One card of a Safety board's summary strip (14px label, 24px figure, 14px sub
 * line; `size="lg"` = the Violations board's larger card). Lay several out in
 * `grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3`. With `onClick` it
 * renders as a toggle button; `pressed` marks it selected.
 */
export function SafetySummaryCard({
  label,
  value,
  sub,
  tone = "neutral",
  dot,
  labelAddon,
  onClick,
  pressed = false,
  size = "md",
  className,
}: SafetySummaryCardProps) {
  const sizes = SIZE_CLASSES[size];
  const body = (
    <>
      <span
        className={cn(
          "flex min-w-0 flex-wrap items-center gap-2 text-label-secondary",
          sizes.label,
        )}
      >
        {dot ? (
          <span
            aria-hidden
            className={cn("size-2 shrink-0 rounded-full", SAFETY_TONE_CLASSES[dot].dot)}
          />
        ) : null}
        <span>{label}</span>
        {labelAddon}
      </span>
      <span
        className={cn("font-semibold tabular-nums", sizes.value, SAFETY_TONE_CLASSES[tone].text)}
      >
        {value}
      </span>
      {sub !== undefined && sub !== null ? (
        // Two lines at most (one on `lg`, as its frames draw it) — a long server
        // line (Compliance's name lists) must not stretch the whole strip, and
        // the card keeps its skeleton's height; the rest is in the tooltip.
        <TruncatedText lines={size === "lg" ? 1 : 2} className={sizes.sub}>
          {sub}
        </TruncatedText>
      ) : null}
    </>
  );

  const frame = cn(
    "flex flex-col items-start border text-left",
    sizes.frame,
    pressed ? "border-primary bg-primary/10" : "border-line bg-surface-card",
    className,
  );

  if (!onClick) return <div className={frame}>{body}</div>;

  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(frame, "cursor-pointer transition-colors hover:border-primary/60", focusRing)}
    >
      {body}
    </button>
  );
}

/**
 * A `SafetySummaryCard` while its figures load: the same frame and the same
 * three line boxes (label, figure, one sub line), each holding a bar — so the
 * strip keeps the loaded card's height and nothing below it moves.
 */
export function SafetySummaryCardSkeleton({
  size = "md",
  className,
}: {
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "flex flex-col items-start border border-line bg-surface-card",
        SIZE_CLASSES[size].frame,
        className,
      )}
    >
      <span className={cn("flex items-center", size === "lg" ? "h-6" : "h-5")}>
        <Skeleton className="h-3.5 w-24" />
      </span>
      <span className={cn("flex items-center", size === "lg" ? "h-10" : "h-8")}>
        <Skeleton className={size === "lg" ? "h-7 w-14" : "h-6 w-12"} />
      </span>
      <span className="flex h-5 items-center">
        <Skeleton className="h-3.5 w-32" />
      </span>
    </div>
  );
}
