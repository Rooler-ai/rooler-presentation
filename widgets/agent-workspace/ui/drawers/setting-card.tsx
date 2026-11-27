"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * Controls inside a setting card sit on white at 50px — taller than the app's
 * standard 36px field, because a drawer holds one decision per card and the
 * control is the card's subject rather than one row of a dense form.
 */
export const drawerControlClass = "h-[50px] rounded-xl border-line bg-surface shadow-none";

/**
 * One decision in a pipeline drawer: what it is (icon, title, the sentence
 * saying why you'd touch it) and the control that sets it, on a tinted card so
 * a drawer of six settings reads as six things rather than one long form.
 */
export function SettingCard({
  icon,
  title,
  description,
  children,
  className,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-2 rounded-xl border border-line bg-surface-card p-3",
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-primary [&_svg]:size-4"
          aria-hidden
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-label">{title}</p>
          {description ? <p className="mt-0.5 text-sm text-label-tertiary">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}
