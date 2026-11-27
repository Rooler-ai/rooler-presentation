/**
 * Deep agent TanStack Query key factory — public contract of the feature.
 * External code (widget, realtime hook) may import only this module to
 * invalidate cache without pulling UI or hooks.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("deep-agent");

export const deepAgentKeys = {
  /**
   * Cross-scope prefix — for cache LOOKUPS and invalidations only, never a
   * query key (a conversation list cached under a wider selection still names
   * the company of a thread the current selection cannot read).
   */
  root: () => ["deep-agent"] as const,

  /** Root — invalidates every deep-agent query for the given company. */
  all: base.all,

  /** Conversation list. */
  lists: base.lists,
  list: base.list,

  /** Single conversation. */
  detail: base.detail,

  /**
   * One conversation's message thread. `leaf` distinguishes viewing a
   * non-active branch (`messages/history?leaf=`) from the active one — NOT
   * `before`/`after`, those are per-page `pageParam`s for
   * `useDeepMessagesHistoryQuery`'s infinite query, not part of the list's identity.
   */
  history: (scopeKey: QueryScope, conversationUuid: string, leaf?: string | null) =>
    base.sub(scopeKey, "history", conversationUuid, leaf ?? "active"),

  /** Every version at one fork point — "1 of N" branch switcher. */
  siblings: (scopeKey: QueryScope, conversationUuid: string, messageUuid: string) =>
    base.sub(scopeKey, "siblings", conversationUuid, messageUuid),

  /** Currently-active runs for one conversation (a conversation may have more than one). */
  runs: (scopeKey: QueryScope, conversationUuid: string) =>
    base.sub(scopeKey, "runs", conversationUuid),

  /** Open pending (HITL) actions for one conversation. */
  pending: (scopeKey: QueryScope, conversationUuid: string) =>
    base.sub(scopeKey, "pending", conversationUuid),

  /** `{default, allowed}` model catalog. */
  models: (scopeKey: QueryScope) => base.sub(scopeKey, "models"),

  /** The "Needs attention" feed (BAC-451) — one per selection (it spans it), whatever the limit. */
  attention: (scopeKey: QueryScope) => base.sub(scopeKey, "attention"),

  /** The voices the agent can speak with on one call path — the same for everyone. */
  voices: (scopeKey: QueryScope, provider: string) => base.sub(scopeKey, "voices", provider),
};
