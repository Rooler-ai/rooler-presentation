/** App chat — TanStack Query key factory (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("app-chat");

export const appChatKeys = {
  ...base,
  /** One channel's messages; `params` keeps search/pagination variants apart. */
  messages: (scopeKey: QueryScope, channelUuid: string, params?: unknown) =>
    base.sub(scopeKey, "messages", channelUuid, params ?? {}),
  /** Prefix over every cached variant of one channel's messages. */
  messagesScope: (scopeKey: QueryScope, channelUuid: string) =>
    base.sub(scopeKey, "messages", channelUuid),
  /** `companyUuid` = the list narrowed to one company (a new chat under several); `null` = the selection. */
  validUsers: (scopeKey: QueryScope, search: string, companyUuid: string | null = null) =>
    base.sub(scopeKey, "valid-users", search, companyUuid ?? "selection"),
};
