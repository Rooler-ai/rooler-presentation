import type { SupportTicket } from "@/shared/lib/posthog";

import { isResolved } from "./support-format";

/** A conversation nobody has written in for this long leaves the home. */
const QUIET_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Whether the home's card lists a conversation: the ones still going. A
 * resolved one, and one nobody — the person or the team — has written in for a
 * week, are left to the full list ("Show all"). The exception is a reply the
 * person has not read: the sidebar's badge counts it, so it stays where the
 * badge leads, whatever its status or age.
 */
export function isOnHome(ticket: SupportTicket, now: number = Date.now()): boolean {
  if ((ticket.unread_count ?? 0) > 0) return true;
  if (isResolved(ticket.status)) return false;
  const lastWrittenAt = Date.parse(ticket.last_message_at ?? ticket.created_at);
  // Written this way round, a date that cannot be read hides nothing.
  return !(now - lastWrittenAt >= QUIET_AFTER_MS);
}

/** The home card's conversations, in the order they were given. */
export const homeTickets = (
  tickets: readonly SupportTicket[],
  now: number = Date.now(),
): SupportTicket[] => tickets.filter((ticket) => isOnHome(ticket, now));
