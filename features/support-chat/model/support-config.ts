import type { SupportConfigRead } from "@/shared/api/generated/models";
import {
  DOCS_EMAIL_INTEGRATION_URL,
  DOCS_HOME_URL,
  DOCS_LAYOUT_GUIDE_URL,
  DOCS_TELEGRAM_INTEGRATION_URL,
} from "@/shared/config/external-links";

import { httpsUrl } from "../lib/safe-url";

/**
 * The static half of the support chat: what PostHog's conversations API has no
 * word for — the reply time the team promises, its hours, the help articles.
 * Rooler staff keep it on the backend (`GET /support/config`, BAC-528);
 * `toSupportContent` is how the chat reads it.
 *
 * The config also lists the team (`team[]`, with photos and who is on shift).
 * The chat draws no team, by decision — nothing here reads it.
 */

export interface SupportArticle {
  title: string;
  description: string | null;
  href: string;
}

export interface SupportContent {
  /** "We typically reply in under 10 minutes" — `null` when nobody has promised one. */
  replyTime: string | null;
  /** The support hours line — `null` when there is none. */
  hours: string | null;
  articles: readonly SupportArticle[];
  helpCenterUrl: string;
}

/**
 * What the chat stands on without the config — not saved yet (404), or the
 * request failed: the docs' own pages, and no reply time. A promise nobody
 * made is not the app's to print.
 */
export const SUPPORT_CONTENT_FALLBACK: SupportContent = {
  replyTime: null,
  hours: null,
  articles: [
    {
      title: "Getting started with Rooler",
      description: "The basics: loads, dispatch, drivers and your fleet",
      href: DOCS_HOME_URL,
    },
    {
      title: "Connect Telegram",
      description: "Message drivers and groups from the app",
      href: DOCS_TELEGRAM_INTEGRATION_URL,
    },
    {
      title: "Connect your email",
      description: "Read and send mail next to your loads",
      href: DOCS_EMAIL_INTEGRATION_URL,
    },
    {
      title: "Customize your layout",
      description: "Tables, columns and views that fit how you work",
      href: DOCS_LAYOUT_GUIDE_URL,
    },
  ],
  helpCenterUrl: DOCS_HOME_URL,
};

const textOrNull = (value: string | null | undefined): string | null => value?.trim() || null;

/**
 * The backend's config as the chat draws it. Staff type these values, so they
 * are read defensively: blank text is no text, and an article or a Help Center
 * address that is not an https link is left out rather than made clickable.
 */
export function toSupportContent(config: SupportConfigRead): SupportContent {
  return {
    replyTime: textOrNull(config.reply_time_text),
    hours: textOrNull(config.hours_text),
    articles: (config.help_articles ?? []).flatMap((article) => {
      const title = textOrNull(article.title);
      const href = httpsUrl(article.url);
      return title && href ? [{ title, description: textOrNull(article.description), href }] : [];
    }),
    helpCenterUrl: httpsUrl(config.help_center_url) ?? SUPPORT_CONTENT_FALLBACK.helpCenterUrl,
  };
}
