"use client";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";

import { EntityLink } from "./entity-link";

/**
 * A broker's name as a link to their detail page (`?from=` back-link included)
 * — the twin of `DriverPageLink` / `DispatcherPageLink`, for every table and
 * panel that names a broker. Without a uuid the name renders as plain text:
 * some payloads carry the name only.
 */
export function BrokerPageLink({
  brokerUuid,
  name,
  className,
}: {
  brokerUuid?: string | null;
  name?: string | null;
  className?: string;
}) {
  const { brokerPageHref } = useEntityDetailUrlOpeners();

  if (!name?.trim()) return null;
  if (!brokerUuid)
    return <span className={cn("truncate text-sm font-medium", className)}>{name}</span>;

  return (
    <EntityLink href={brokerPageHref(brokerUuid)} className={className}>
      {name}
    </EntityLink>
  );
}
