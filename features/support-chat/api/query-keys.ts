/**
 * Support chat cache keys. Keyed by the browser's support session id — the
 * access key to its tickets — not by the company scope: PostHog Support knows
 * nothing about `?company=`, and a logout (`posthog.reset()`) mints a new
 * session, so the next person never reads the last one's tickets from cache.
 * The prefix is listed in `SELECTION_INDEPENDENT_KEY_PREFIXES`
 * (`widgets/tenant-shell/lib/selection-independent-keys.ts`).
 */
export const supportChatKeys = {
  /** `GET /support/config` — the same for everybody, so no session in it. */
  config: () => ["support-chat", "config"] as const,
  all: (sessionId: string | null) => ["support-chat", sessionId ?? "none"] as const,
  tickets: (sessionId: string | null) => [...supportChatKeys.all(sessionId), "tickets"] as const,
  messages: (sessionId: string | null, ticketId: string) =>
    [...supportChatKeys.all(sessionId), "messages", ticketId] as const,
};
