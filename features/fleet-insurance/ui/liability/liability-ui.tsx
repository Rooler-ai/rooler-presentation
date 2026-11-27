"use client";

import type { ComponentType, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

import { INSURANCE_TONE_PILL_CLASS, type InsuranceTone } from "../../model/types";

/** Tone → icon / text colour (tokens only). */
export const LIABILITY_TONE_TEXT_CLASS: Record<InsuranceTone, string> = {
  bad: "text-accent-red",
  warn: "text-accent-orange",
  ok: "text-accent-green",
  info: "text-accent-blue",
  muted: "text-label-secondary",
};

/** Tone → a tinted card (the state header, the banner). */
export const LIABILITY_TONE_CARD_CLASS: Record<InsuranceTone, string> = {
  bad: "border-accent-red/40 bg-accent-red/5",
  warn: "border-accent-orange/40 bg-accent-orange/5",
  ok: "border-accent-green/40 bg-accent-green/5",
  info: "border-accent-blue/40 bg-accent-blue/5",
  muted: "border-line bg-surface-secondary",
};

export function LiabilityPill({
  tone,
  children,
  className,
}: {
  tone: InsuranceTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full border border-line px-2 text-[11px] leading-none font-medium whitespace-nowrap",
        INSURANCE_TONE_PILL_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A neutral chip — USDOT, dockets, coverage types. */
export function LiabilityChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-5 shrink-0 items-center rounded-md border border-line bg-surface-secondary px-1.5 text-[11px] leading-none font-medium text-label-secondary">
      {children}
    </span>
  );
}

/** Section card with an uppercase icon header, as on Carrier safety › Authority. */
export function LiabilitySection({
  title,
  icon: Icon,
  aside,
  children,
}: {
  title: string;
  icon: ComponentType<{ className?: string }>;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <Icon className="size-4 text-label-secondary" aria-hidden />
        <h3 className="text-xs font-semibold tracking-wide text-label-secondary uppercase">
          {title}
        </h3>
        {aside ? <div className="ml-auto flex items-center gap-2">{aside}</div> : null}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Label / value pair in a detail grid. */
export function LiabilityField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-label-tertiary">{label}</dt>
      <dd className="truncate text-sm text-label">{value}</dd>
    </div>
  );
}
