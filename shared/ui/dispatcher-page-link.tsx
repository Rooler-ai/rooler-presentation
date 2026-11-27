"use client";

import { DISPATCHER_PAGE_ENABLED } from "@/shared/config/feature-flags";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";

import { EntityLink } from "./entity-link";

/**
 * A dispatcher's name as a link to their detail page (`?from=` back-link
 * included) — the twin of `DriverPageLink`, for every table and panel that
 * mentions a dispatcher. Without a uuid the name renders as plain text: several
 * payloads (live board rows, analytics rows) still carry the name only. The
 * same plain text while the page is parked (`DISPATCHER_PAGE_ENABLED`), so no
 * table or panel links into a page the sidebar hides.
 */
export function DispatcherPageLink({
  dispatcherUuid,
  name,
  className,
}: {
  dispatcherUuid?: string | null;
  name?: string | null;
  className?: string;
}) {
  const { dispatcherPageHref } = useEntityDetailUrlOpeners();

  if (!name?.trim()) return null;
  if (!dispatcherUuid || !DISPATCHER_PAGE_ENABLED)
    return <span className={cn("truncate text-sm font-medium", className)}>{name}</span>;

  return (
    <EntityLink href={dispatcherPageHref(dispatcherUuid)} className={className}>
      {name}
    </EntityLink>
  );
}
