"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/** Selects and inputs inside a call setting card, at the modal's taller scale. */
export const callControlClass = "h-[50px] rounded-xl border-line bg-surface shadow-none";

/**
 * One decision in the trigger-call modal: what it sets, the sentence saying
 * what that means, then the control.
 *
 * Deliberately not the assistant workspace's `SectionCard`: that one is a
 * widget-layer panel at a bigger scale (16px radius, 18px title, tinted
 * variants), and entities cannot import from widgets anyway. They rhyme; they
 * are not the same component.
 */
export function CallSettingCard({
  title,
  description,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-line bg-surface px-3 py-3.5",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-base font-semibold text-label">{title}</p>
        {description ? (
          <p className="mt-1 text-sm font-medium text-label-secondary">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
