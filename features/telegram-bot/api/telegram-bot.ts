import {
  telegramBotCreateLinkToken,
  telegramBotGetMyBotLink,
} from "@/shared/api/generated/telegram-bot/telegram-bot";
import type { BotLinkRead, LinkTokenRead } from "@/shared/api/generated/models";

/** `GET /telegram-bot/me` — whether the bot runs here, and the Telegram account it is linked to. */
export const getBotLink = (): Promise<BotLinkRead> => telegramBotGetMyBotLink();

/**
 * `POST /telegram-bot/link-token` — a `t.me` deep link that links the caller in the
 * organization of their token; no company param — the bot starts in the one selected
 * company, else the only accessible one, else asks with `/company`. Single use and
 * short-lived (`expires_in`), so every attempt asks anew.
 */
export const createLinkToken = (): Promise<LinkTokenRead> => telegramBotCreateLinkToken();

export const telegramBotApi = { getBotLink, createLinkToken };
