"use client";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";

import { EntityLink } from "./entity-link";

/**
 * A driver's name as a link to their detail page (`?from=` back-link
 * included) — the one way tables reference a driver since the drawer died.
 * Without a uuid the name renders as plain text.
 */
export function DriverPageLink({
  driverUuid,
  name,
  className,
}: {
  driverUuid?: string | null;
  name?: string | null;
  className?: string;
}) {
  const { driverPageHref } = useEntityDetailUrlOpeners();

  if (!name?.trim()) return null;
  // Merged, not either/or — a caller adding e.g. `font-medium` must not lose
  // the truncation of the plain-text fallback.
  if (!driverUuid)
    return <span className={cn("truncate text-sm font-medium", className)}>{name}</span>;

  return (
    <EntityLink href={driverPageHref(driverUuid)} className={className}>
      {name}
    </EntityLink>
  );
}
