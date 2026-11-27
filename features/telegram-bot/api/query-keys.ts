/**
 * Rooler bot TanStack Query key factory — public contract of the slice. Root
 * `["telegram-bot", <orgUuid>]`, NOT the company scope key: the link follows the user and
 * `personal_integration:read` comes from the org-wide role, so `/me` is the same under every
 * `?company=` selection and a selection change must not refetch it. An organization switch
 * clears the whole cache. features/integrations refreshes the literal `["telegram-bot"]`
 * prefix after it removes or tests the link row, since it can't import this.
 */
type OrgKey = string | null | undefined;

export const telegramBotKeys = {
  all: (orgUuid: OrgKey) => ["telegram-bot", orgUuid || "none"] as const,

  /** `GET /telegram-bot/me`. */
  me: (orgUuid: OrgKey) => [...telegramBotKeys.all(orgUuid), "me"] as const,
};
