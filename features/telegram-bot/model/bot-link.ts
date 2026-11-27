/**
 * The Rooler bot's key in the integrations catalog, carried by its connection rows too. Not
 * `telegram`: that card logs the user's own account in (phone → code) to message drivers and
 * brokers; this one links them to the bot that sends them loads, alerts and approvals.
 */
export const TELEGRAM_BOT_PROVIDER_KEY = "telegram-bot";

/** `/me.status` once the user blocked the bot in Telegram; writing to it again clears it. */
export const BOT_BLOCKED_STATUS = "disconnected";

/** How often `/me` is asked while a link waits for the user to tap Start. */
export const LINK_POLL_INTERVAL_MS = 3000;
