import { type QueryScope, createQueryKeys } from "@/shared/api/create-query-keys";

const base = createQueryKeys("telegram-bot", "company");

/**
 * The company's side of the Rooler bot — connected Telegram groups and the
 * custom (BotFather) bots. Root `["telegram-bot", "company", scopeKey]`, apart
 * from `features/telegram-bot`'s per-user `["telegram-bot", scopeKey]` link
 * keys. Shared by Administration › Telegram and › Safety events & Telegram, so
 * a switch flipped on one page is current on the other.
 */
export const telegramBotCompanyKeys = {
  ...base,
  /** `GET /telegram-bot/groups`. */
  groups: (scopeKey: QueryScope) => base.sub(scopeKey, "groups"),
  /** `GET /telegram-bot/drivers/{uuid}/groups` — the group(s) connected for this driver. */
  driverGroups: (scopeKey: QueryScope, driverUuid: string) =>
    base.sub(scopeKey, "driver-groups", driverUuid),
  /** `GET /telegram-bot/custom-bots`. */
  customBots: (scopeKey: QueryScope) => base.sub(scopeKey, "custom-bots"),
};
