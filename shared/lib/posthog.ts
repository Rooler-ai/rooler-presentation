import posthog from "posthog-js";

import { posthogEnv } from "@/shared/config/posthog-env";
import { breadcrumb, reportMessage } from "@/shared/lib/monitoring";

/**
 * Thin guard layer over `posthog-js` for call sites outside client components
 * (hooks, mutation callbacks). The SDK only initialises when a key is present
 * (`posthog-env.ts`), so every helper no-ops without one instead of tripping
 * the SDK's "not initialised" warnings.
 *
 * Deliberately NOT re-exported from the `@/shared/lib` barrel: the barrel is
 * imported transitively by Server Components, and `posthog-js` belongs in the
 * client graph only. Import this file directly.
 */

/**
 * The current session replay id, for a bug report's `posthog_session_id` —
 * a developer opens the replay from the report. `null` without a key (local
 * dev) or before the SDK started a session.
 */
export function getPosthogSessionId(): string | null {
  if (!posthogEnv.key) return null;
  try {
    return posthog.get_session_id() || null;
  } catch {
    return null;
  }
}

/**
 * A product event for funnels ("announcement shown", …) next to the SDK's own
 * autocapture. Names are plain lower-case phrases; properties carry ids, never
 * personal data. No-ops without a key, and never throws into the caller.
 */
export function captureProductEvent(name: string, properties?: Record<string, unknown>): void {
  if (!posthogEnv.key) return;
  try {
    posthog.capture(name, properties);
  } catch (error) {
    breadcrumb("posthog", "capture failed", { name, error: String(error) }, "warning");
  }
}

/**
 * Drop the identified person and device id (logout): the next login on this
 * browser may be a different user, and identify persists in a cookie.
 */
export function resetAnalyticsIdentity(): void {
  if (posthogEnv.key) posthog.reset();
}

// ---------------------------------------------------------------------------
// Support chat (PostHog Support — `conversations` in the SDK)
// ---------------------------------------------------------------------------

/**
 * The support chat is drawn by the app (`features/support-chat`), not by
 * PostHog's widget: the project keeps `widgetEnabled: false`, so the SDK never
 * renders its own launcher, and nothing here calls `conversations.show()` /
 * `open()`. These wrappers are the only door to the conversations API — the
 * `posthog-js` import is allow-listed in this file — and they normalise the
 * SDK's two failure shapes: `null` (module not loaded / Support off) becomes
 * `SupportUnavailableError`, a thrown request error is passed through.
 *
 * Tickets belong to the browser's widget session id (persisted by the SDK in
 * `ph_conv_<key>`), so the cache keys carry it: a logout runs `posthog.reset()`,
 * which mints a new session, and the next person never reads the last one's
 * tickets out of the cache.
 */

export type {
  GetMessagesResponse as SupportMessagesPage,
  Message as SupportMessage,
  MessageAuthorType as SupportAuthorType,
  SendMessageResponse as SupportSendResult,
  Ticket as SupportTicket,
  TicketStatus as SupportTicketStatus,
  TipTapDoc as SupportRichContent,
  TipTapNode as SupportRichNode,
} from "posthog-js";

/** Toast text when the chat can't reach Support at all. */
export const SUPPORT_CHAT_UNAVAILABLE_MESSAGE =
  "Support chat is unavailable right now. Please try again in a moment.";

/** Thrown by the wrappers when the SDK answers `null` — Support is not reachable from this browser. */
export class SupportUnavailableError extends Error {
  constructor(readonly reason: string) {
    super(`Support chat unavailable: ${reason}`);
    this.name = "SupportUnavailableError";
  }
}

/** The widget API rate-limits (429) and says so in the message — an expected outcome, not a bug. */
export const isSupportRateLimited = (error: unknown): boolean =>
  error instanceof Error && /too many requests|429/i.test(error.message);

const unavailableReason = (): string =>
  posthogEnv.key
    ? String(posthog.conversations.getUnavailableReason() ?? "not_loaded")
    : "sdk_disabled";

/** `true` once the conversations module has loaded and Support is on for the project. */
export function isSupportChatAvailable(): boolean {
  return Boolean(posthogEnv.key) && posthog.conversations.isAvailable();
}

/**
 * The SDK's reasons that mean "not yet": it is still fetching its remote config
 * or the conversations bundle — the first seconds after a page load.
 */
const SUPPORT_STARTING_REASONS: ReadonlySet<string> = new Set([
  "remote_config_pending",
  "initializing",
  "not_loaded",
]);

/**
 * `true` while Support is neither up nor ruled out. A click in that window
 * should wait for it, not be told "unavailable" (and not be reported as a dead
 * entry).
 */
export function isSupportChatStarting(): boolean {
  return (
    Boolean(posthogEnv.key) &&
    !posthog.conversations.isAvailable() &&
    SUPPORT_STARTING_REASONS.has(unavailableReason())
  );
}

/**
 * Report a dead Support entry once per reason, so a chat that can never load
 * is visible in PostHog instead of only to the person clicking it.
 */
export function reportSupportUnavailable(): void {
  const reason = unavailableReason();
  reportMessage(`Support chat unavailable: ${reason}`, {
    level: "warning",
    fingerprint: ["support-chat-unavailable", reason],
    tags: { support_chat: reason },
  });
}

const requireAvailable = (): void => {
  if (!isSupportChatAvailable()) throw new SupportUnavailableError(unavailableReason());
};

const orUnavailable = <T>(value: T | null): T => {
  if (value === null) throw new SupportUnavailableError(unavailableReason());
  return value;
};

/** The browser's support identity — the access key to its tickets; `null` until the module loads. */
export function getSupportSessionId(): string | null {
  if (!isSupportChatAvailable()) return null;
  return posthog.conversations.getWidgetSessionId();
}

/**
 * Tickets to read for the home list and the unread badge. One page, no
 * pagination: a person with more conversations than this on one browser is
 * not a real case.
 */
const SUPPORT_TICKET_LIMIT = 50;

export async function fetchSupportTickets() {
  requireAvailable();
  const page = orUnavailable(
    await posthog.conversations.getTickets({ limit: SUPPORT_TICKET_LIMIT }),
  );
  return page.results;
}

/**
 * One ticket's messages (50 per page, oldest first), `after` for the next page
 * or for "what's new since". Side effect worth knowing: the SDK makes the
 * ticket its current one, which is how `sendSupportReply` lands in it.
 */
export async function fetchSupportMessages(ticketId: string, after?: string) {
  requireAvailable();
  return orUnavailable(await posthog.conversations.getMessages(ticketId, after));
}

/**
 * Send a message. `ticketId: null` starts a new conversation; otherwise the
 * ticket is made current first (`getMessages` is the SDK's only switch — its
 * `sendMessage` writes to the current ticket and takes no id), so a reply
 * always lands in the thread the person is looking at.
 *
 * Name and email are not passed: the SDK takes them from the identified
 * person (`$name` / `$email`, set by `PosthogScopeSync`).
 */
export async function sendSupportMessage(text: string, ticketId: string | null) {
  requireAvailable();
  const { conversations } = posthog;
  if (ticketId && conversations.getCurrentTicketId() !== ticketId) {
    orUnavailable(await conversations.getMessages(ticketId));
  }
  return orUnavailable(await conversations.sendMessage(text, undefined, ticketId === null));
}

export async function markSupportTicketRead(ticketId: string) {
  requireAvailable();
  return orUnavailable(await posthog.conversations.markAsRead(ticketId));
}

/** The SDK's own "the conversations module initialised" event. */
const isConversationsLoaded = (event: unknown): boolean =>
  typeof event === "object" &&
  event !== null &&
  (event as { event?: unknown }).event === "$conversations_loaded";

/** After its event the SDK is given this long to report itself available: 40 × 50 ms. */
const READY_SETTLE_MS = 50;
const READY_SETTLE_TRIES = 40;

/**
 * Calls `handler` once the conversations module is up — and again each time it
 * loads anew (after a `posthog.reset()`). The chat and the sidebar badge
 * usually mount before that and need it to know when to read. Returns an
 * unsubscribe function.
 *
 * The signal is the SDK's `$conversations_loaded` event, but not the instant it
 * is captured: the SDK captures it from inside its manager's constructor, one
 * step BEFORE it holds that manager, so `isAvailable()` is still false right
 * there. A handler called then reads "no session" and is never called again —
 * which left the sidebar's unread badge empty for good, and a chat opened in
 * the page's first seconds on its loading state. So the handler runs when the
 * SDK reports itself available: on the next tick in practice, the short wait
 * being the margin should the SDK grow more steps in between.
 */
export function onSupportChatReady(handler: () => void): () => void {
  if (!posthogEnv.key) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const settle = (triesLeft: number) => {
    // Out of tries the handler still runs — it reads whatever state there is.
    if (posthog.conversations.isAvailable() || triesLeft <= 0) handler();
    else timer = setTimeout(() => settle(triesLeft - 1), READY_SETTLE_MS);
  };
  const unsubscribe = posthog.on("eventCaptured", (event: unknown) => {
    if (!isConversationsLoaded(event)) return;
    clearTimeout(timer);
    timer = setTimeout(() => settle(READY_SETTLE_TRIES), 0);
  });
  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}

/** Breadcrumb for an expected Support failure (429, offline) — kept off the error stream. */
export function supportBreadcrumb(message: string, data?: Record<string, unknown>): void {
  breadcrumb("support", message, data, "warning");
}
