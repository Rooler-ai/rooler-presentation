/**
 * Rooler bot (Telegram) — public API.
 * Import from `@/features/telegram-bot` only; avoid deep imports.
 *
 * Not `@/features/telegram`: that slice logs the user's own Telegram account in to message
 * drivers and brokers; this one links the user to the bot that sends them loads, alerts and
 * approvals. The integrations pages compose its pieces (features can't import each other).
 */
export { telegramBotKeys } from "./api";
export { TELEGRAM_BOT_PROVIDER_KEY } from "./model";
export { useTelegramBotAvailability } from "./hooks";
export { TelegramBotConnectDialog, TelegramBotLinkPanel, TelegramNotificationsSetting } from "./ui";
