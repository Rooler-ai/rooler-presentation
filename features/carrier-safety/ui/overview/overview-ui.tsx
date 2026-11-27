"use client";

import type { ReactNode } from "react";

import { IconAlertTriangle, IconCheck, IconXClose } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import type { Tone } from "./overview-format";

/** Pill colours per tone — design tokens only (tinted accent + accent text). */
export const TONE_PILL: Record<Tone, string> = {
  positive: "bg-accent-green/10 text-accent-green",
  caution: "bg-accent-orange/10 text-accent-orange",
  negative: "bg-accent-red/10 text-accent-red",
  neutral: "bg-surface-secondary text-label-secondary",
};

export const TONE_TEXT: Record<Tone, string> = {
  positive: "text-accent-green",
  caution: "text-accent-orange",
  negative: "text-accent-red",
  neutral: "text-label-secondary",
};

export const TONE_BAR: Record<Tone, string> = {
  positive: "bg-accent-green",
  caution: "bg-accent-orange",
  negative: "bg-accent-red",
  neutral: "bg-label-tertiary",
};

/** Small rounded chip (DOT, MC, status, rating …). */
export function Pill({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
        TONE_PILL[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Round status glyph from the risk-factors design: ✓ strength, ! caution, ✕ risk, • info. */
export function ToneIcon({ tone, className }: { tone: Tone; className?: string }) {
  const glyph =
    tone === "positive" ? (
      <IconCheck className="size-3" aria-hidden />
    ) : tone === "caution" ? (
      <IconAlertTriangle className="size-3" aria-hidden />
    ) : tone === "negative" ? (
      <IconXClose className="size-3" aria-hidden />
    ) : (
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
    );
  return (
    <span
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded-full",
        TONE_PILL[tone],
        className,
      )}
    >
      {glyph}
    </span>
  );
}

/** Section card: uppercase caption title, optional trailing slot, body. */
export function OverviewCard({
  title,
  trailing,
  className,
  children,
}: {
  title: ReactNode;
  trailing?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("rounded-xl border border-line bg-surface px-5 py-4", className)}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-label-secondary uppercase">
          {title}
        </h3>
        {trailing ? <div className="ml-auto flex items-center gap-2">{trailing}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** Tertiary label over a value — the profile card's field. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-label-tertiary">{label}</span>
      <div className="text-sm text-label">{children}</div>
    </div>
  );
}

/** Headline figure tile (24-month summary numbers). */
export function StatTile({
  label,
  value,
  caption,
  tone,
}: {
  label: string;
  value: string;
  caption?: string | null;
  tone?: Tone;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-surface-secondary px-3 py-2.5">
      <span className="truncate text-xs text-label-tertiary">{label}</span>
      <span className={cn("text-lg font-semibold text-label", tone && TONE_TEXT[tone])}>
        {value}
      </span>
      {caption ? <span className="truncate text-xs text-label-tertiary">{caption}</span> : null}
    </div>
  );
}
