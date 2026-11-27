import type { ReactNode } from "react";

import { SAFETY_TONE_CLASSES, type SafetyTone } from "@/entities/safety";
import { cn } from "@/shared/lib/cn";

import type { RecordChip } from "../lib/record-display";
import { ScopedLink } from "@/shared/ui";

/** The 22px status pill of the record view (category status, preventability, results). */
export function RecordPill({
  tone,
  children,
  className,
}: {
  tone: SafetyTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center rounded-full px-2.5 text-xs/4 font-medium whitespace-nowrap",
        SAFETY_TONE_CLASSES[tone].pill,
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A {@link RecordChip} as a pill. */
export function RecordChipPill({ chip, className }: { chip: RecordChip; className?: string }) {
  return (
    <RecordPill tone={chip.tone} className={className}>
      {chip.label}
    </RecordPill>
  );
}

/** A chip that opens a page (a dispute, a crash). */
export function RecordChipLink({ chip, href }: { chip: RecordChip; href: string }) {
  return (
    <ScopedLink
      href={href}
      className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <RecordPill tone={chip.tone} className="hover:opacity-80">
        {chip.label}
      </RecordPill>
    </ScopedLink>
  );
}

/**
 * The percentile bar: the fill (red over the threshold, blue under) and a tick
 * at the threshold, named for screen readers.
 */
export function PercentileBar({
  fill,
  tick,
  over,
  label,
}: {
  /** 0–100. */
  fill: number;
  /** 0–100. */
  tick: number;
  over: boolean;
  label: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className="relative block h-1.5 w-full rounded-full bg-surface-tertiary"
    >
      <span
        className={cn(
          "absolute inset-y-0 left-0 rounded-full",
          over ? "bg-accent-red" : "bg-accent-blue",
        )}
        style={{ width: `${fill}%` }}
      />
      <span
        aria-hidden
        className="absolute -top-1 h-3.5 w-0.5 rounded-full bg-label"
        style={{ left: `calc(${tick}% - 1px)` }}
      />
    </span>
  );
}

/** A primary-coloured text button (section actions, "Show more"). */
export function TextButton({
  onClick,
  children,
  disabled,
  className,
  ...rest
}: {
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  "aria-expanded"?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "cursor-pointer rounded text-sm/5 font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50 disabled:hover:no-underline",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
