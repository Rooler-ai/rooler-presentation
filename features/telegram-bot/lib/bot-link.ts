import type { BotLinkRead } from "@/shared/api/generated/models";

import { BOT_BLOCKED_STATUS } from "../model";

/**
 * Whether the bot runs here, as far as `/me` tells — what the catalog card goes by. `"off"`
 * hides it; `"unknown"` (still loading, or a failure that says nothing) keeps it, so a slow or
 * flaky read never takes a working card away. The panel and the master switch wait for
 * `enabled: true` instead (`isBotAvailable`).
 */
export type BotAvailability = "available" | "off" | "unknown";

/**
 * `enabled: false` is the bot switched off (or not set up) on this deployment; a 404 is a
 * deploy with no `/me` at all — production, until the bot ships there.
 */
export const botAvailability = (
  me: BotLinkRead | undefined,
  errorStatus: number | undefined,
): BotAvailability => {
  if (me) return me.enabled ? "available" : "off";
  return errorStatus === 404 ? "off" : "unknown";
};

/** `/me` answered and the bot runs here. */
export const isBotAvailable = (me: BotLinkRead | null | undefined): me is BotLinkRead =>
  me?.enabled === true;

/** The user blocked the bot in Telegram: still linked, but the bot can't reach them. */
export const isBotBlocked = (me: BotLinkRead | null | undefined): boolean =>
  me?.status === BOT_BLOCKED_STATUS;

/**
 * The link an attempt waited for has landed. A first link is news on its own; linking again
 * replaces the row, so for a user who was linked already only a NEW `connection_uuid`
 * counts — `linked` was true all along.
 */
export const linkDetected = (
  me: BotLinkRead | null | undefined,
  previousConnectionUuid: string | null,
): boolean => {
  if (me?.linked !== true) return false;
  if (previousConnectionUuid === null) return true;
  return (me.connection_uuid ?? null) !== previousConnectionUuid;
};

const bareUsername = (username: string) => username.trim().replace(/^@+/, "");

/** `@name` for display, whether or not the backend sent the `@`. */
export const atHandle = (username: string): string => `@${bareUsername(username)}`;

/** The bot's chat in Telegram. */
export const botUrl = (botUsername: string): string =>
  `https://t.me/${encodeURIComponent(bareUsername(botUsername))}`;

/**
 * A company's or organization's name by uuid, from the user's own lists (`me.companies[]`,
 * `GET /auth/me/organizations`) — never the page's selection, the bot picks its own. Null
 * when none is set or the list doesn't carry it — better no row than a uuid.
 */
export const nameOfUuid = (
  rows: readonly { uuid: string; name: string }[],
  uuid: string | null | undefined,
): string | null => {
  if (!uuid) return null;
  const id = uuid.toLowerCase();
  const row = rows.find((candidate) => candidate.uuid.toLowerCase() === id);
  return row?.name.trim() || null;
};

/**
 * The organization the bot answers for, by name — only for someone in several
 * organizations (the bot then offers `/organization`); with one there is nothing to tell.
 */
export const botOrganizationName = (
  organizations: readonly { uuid: string; name: string }[] | undefined,
  activeOrganizationUuid: string | null | undefined,
): string | null =>
  organizations && organizations.length > 1
    ? nameOfUuid(organizations, activeOrganizationUuid)
    : null;

/**
 * The connect dialog's company line. `POST /telegram-bot/link-token` binds the link to the
 * company only when exactly ONE is selected; under several (or all, the default) the bot
 * asks which company to show.
 */
export const linkCompanyNote = (selectedCompanyName: string | null): string =>
  selectedCompanyName
    ? `The bot will show ${selectedCompanyName} — switch it there any time with /company.`
    : "The bot will ask which company to show.";
