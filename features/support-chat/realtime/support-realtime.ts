import type { QueryClient } from "@tanstack/react-query";

import { supportChatKeys } from "../api/query-keys";

/**
 * Has a `support.*` event reached this browser since the page loaded? The
 * events need a chain that is set up per environment — a PostHog workflow, the
 * backend's webhook and its secret — and the frontend cannot see whether it
 * is. One delivered event is the proof; until then nothing may lean on push.
 */
let delivered = false;

export const hasSupportRealtimeDelivered = (): boolean => delivered;

/** For tests: forget that anything arrived. */
export const resetSupportRealtime = (): void => {
  delivered = false;
};

export interface SupportPollPace {
  /** Push unproven or down: polling is the only way a reply gets here. */
  fast: number;
  /** Push proven and connected: polling is the net under it. */
  live: number;
}

/** After a 429 the API wants a breather, whatever else is true. */
const RATE_LIMITED_POLL_MS = 30_000;

/**
 * How long to wait before asking PostHog again. Pure, for tests.
 *
 * Push does not replace polling, it slows it: only once an event has actually
 * arrived AND the socket is up. Anything less — a stand where the workflow was
 * never created, a dropped connection — keeps the fast pace, so a reply is
 * never later than it is today.
 */
export const supportPollInterval = (
  pace: SupportPollPace,
  state: { rateLimited: boolean; delivered: boolean; connected: boolean },
): number => {
  if (state.rateLimited) return RATE_LIMITED_POLL_MS;
  return state.delivered && state.connected ? pace.live : pace.fast;
};

/**
 * What one `support.*` notification does. It carries no content — which ticket,
 * nothing more — so the chat asks PostHog again: the list (its badge, last
 * message and status) and that ticket's thread. A thread nobody has open is
 * only marked stale; it is read when it is opened.
 */
export function applySupportEvent(
  queryClient: QueryClient,
  sessionId: string | null,
  ticketId: string,
): Promise<void> {
  delivered = true;
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: supportChatKeys.tickets(sessionId) }),
    queryClient.invalidateQueries({ queryKey: supportChatKeys.messages(sessionId, ticketId) }),
  ]).then(() => undefined);
}
