import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * A titled band of related reports — every tab holds more than one subject,
 * and a bare grid of cards leaves the reader to work out which cards belong
 * together. The caption says in one plain sentence what the band answers.
 */
export function ReportGroup({
  title,
  caption,
  children,
  className,
}: {
  title: string;
  caption?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-col gap-0.5 border-b border-line pb-2">
        <h2 className="text-sm leading-5 font-medium text-label">{title}</h2>
        {caption ? <p className="text-xs text-label-tertiary">{caption}</p> : null}
      </div>
      {children}
    </section>
  );
}
