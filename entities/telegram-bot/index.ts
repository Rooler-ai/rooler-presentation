/**
 * The company's side of the Rooler Telegram bot: connected groups (list, the
 * per-kind `notify_*` switches, disconnect, the `/connect` code dialog that
 * watches for the new group) and the company's custom BotFather bot. Shared by
 * Administration › General › Telegram (`features/telegram-settings`) and
 * › Safety › Safety events & Telegram (`features/safety-events`) on one cache.
 * Not `features/telegram` (per-user Telegram accounts) nor `features/telegram-bot`
 * (the user's own link to the bot). Import only from `@/entities/telegram-bot`.
 */
export * from "./model";
export * from "./lib";
export * from "./hooks";
export * from "./ui";
export { telegramBotCompanyKeys } from "./api";
