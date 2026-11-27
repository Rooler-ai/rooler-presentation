import type { LoadDialogsRequest, SearchDialogsRequest } from "@/shared/api/generated/models";
import type { QueryScope } from "@/shared/api/create-query-keys";

const stableKeyPart = (value: unknown) => JSON.stringify(value);

/**
 * TanStack Query key factory for Telegram server state.
 * Used by the hooks, the imperative `queryClient.fetchQuery` helpers and the
 * organization-change reset (which drops the whole `telegramKeys.root` prefix).
 *
 * Every read is scoped: the accounts are integrations connections of the
 * selected companies, and the dialog rows come back enriched with the
 * company-scoped attribute (`associated_driver`, `workflow_status`). Code
 * outside React reads the scope with `readScopeKeyFromLocation()`.
 */
export const telegramKeys = {
  /** Every scope's Telegram cache — the organization-change sweep. */
  root: ["telegram"] as const,

  all: (scopeKey: QueryScope) => ["telegram", scopeKey ?? "none"] as const,

  sessions: (scopeKey: QueryScope) => [...telegramKeys.all(scopeKey), "sessions"] as const,

  dialogs: (scopeKey: QueryScope, sessionUuid: string, options: LoadDialogsRequest) =>
    [...telegramKeys.all(scopeKey), "dialogs", sessionUuid, stableKeyPart(options)] as const,

  dialogSearch: (scopeKey: QueryScope, sessionUuid: string, options: SearchDialogsRequest) =>
    [...telegramKeys.all(scopeKey), "dialogSearch", sessionUuid, stableKeyPart(options)] as const,
  /** One resolved username / link / id — see `useResolveTelegramEntity`. */
  entity: (scopeKey: QueryScope, sessionUuid: string, identifier: string) =>
    [...telegramKeys.all(scopeKey), "entity", sessionUuid, identifier] as const,

  /** Prefix covering every cached messages request for a chat */
  messagesForChat: (scopeKey: QueryScope, sessionUuid: string, chatId: number) =>
    [...telegramKeys.all(scopeKey), "messages", sessionUuid, chatId] as const,

  /**
   * A chat's message history as one paginated entry — see `model/messages-cache.ts`.
   * Page params are `offset_id`s, so they belong to the pages, not the key.
   */
  chatHistory: (scopeKey: QueryScope, sessionUuid: string, chatId: number) =>
    [...telegramKeys.messagesForChat(scopeKey, sessionUuid, chatId), "history"] as const,

  participants: (
    scopeKey: QueryScope,
    sessionUuid: string,
    chatId: number,
    params: { query: string; limit: number; offset: number },
  ) =>
    [
      ...telegramKeys.all(scopeKey),
      "participants",
      sessionUuid,
      chatId,
      stableKeyPart(params),
    ] as const,
};
