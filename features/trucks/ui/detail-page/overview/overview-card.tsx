import type { ElementType, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * The white card of the Main tab's overview blocks, with `InfoGridCard`'s
 * round-icon header (Figma 1729:124211), for the cards whose body is a list
 * rather than a key-value grid. `subtitle` sits under the title in tertiary
 * text — the server's one-line summary ("3 need action · 7 current").
 */
export function OverviewCard({
  icon: Icon,
  title,
  subtitle,
  headerAction,
  className,
  children,
}: {
  icon: ElementType;
  title: string;
  subtitle?: ReactNode;
  headerAction?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex flex-col gap-3 bg-surface p-3", className)}>
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-tertiary">
          <Icon className="size-5 text-label" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col">
          <h3 className="text-lg/6 font-semibold text-label">{title}</h3>
          {subtitle ? (
            <p className="truncate text-sm/5 font-medium text-label-tertiary">{subtitle}</p>
          ) : null}
        </div>
        {headerAction ? <div className="ml-auto shrink-0">{headerAction}</div> : null}
      </div>
      {children}
    </section>
  );
}
