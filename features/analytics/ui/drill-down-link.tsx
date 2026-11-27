"use client";

import type { ReactNode } from "react";

import { EntityLink } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";

/**
 * A row label that opens the list behind it when a link is known, and stays
 * plain text when none is (`useListDrillDown` returns `null` while the
 * target's config is unknown or lacks the field). The same shape as
 * `DispatcherPageLink` / `BrokerPageLink`, for rows keyed by name.
 */
export function DrillDownLink({
  href,
  children,
  className,
}: {
  href: string | null;
  children: ReactNode;
  className?: string;
}) {
  if (!href) return <span className={cn("truncate", className)}>{children}</span>;
  return (
    <EntityLink href={href} className={className}>
      {children}
    </EntityLink>
  );
}
