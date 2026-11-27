"use client";

import { dispatcherOnlineBadge, dispatcherStatusBadge } from "@/entities/dispatcher";
import { StatusBadge } from "@/shared/ui";

/**
 * Membership status as a dot + label, the same read-only badge the drivers
 * table uses. Display-only: the status is WorkOS-mirrored and changes through
 * the member's organization record, never from this list.
 */
export function DispatcherStatusCell({ status }: { status: string }) {
  const { label, dotColor } = dispatcherStatusBadge(status);
  return <StatusBadge label={label} color={dotColor} />;
}

/** Presence as the same dot + label pair, so the two columns read alike. */
export function DispatcherOnlineCell({ isOnline }: { isOnline: boolean }) {
  const { label, dotColor } = dispatcherOnlineBadge(isOnline);
  return <StatusBadge label={label} color={dotColor} />;
}
