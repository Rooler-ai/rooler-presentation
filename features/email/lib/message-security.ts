import type { MailSecurityVerdictDetail, MessageSecurity } from "@/shared/api/generated/models";
import type { MailSecurityVerdictNotification } from "@/shared/realtime/types";

import type { ListEmailMessagesResponse } from "../model/message-types";

/**
 * Mail security on an opened message (docs/guides/cyber_sec/mail-security-frontend.md §1).
 * Pure helpers — no React, no `@/shared/ui`, no entity barrel — so the banner,
 * the cache patch and the realtime handler share them and vitest loads them.
 */

/** What the inbox banner shows: nothing, the "marked as safe" line, or a warning per level. */
export type MessageSecurityBannerState = "released" | "caution" | "suspicious" | "malicious";

const FLAGGED_LEVELS = new Set<string>(["caution", "suspicious", "malicious"]);

/**
 * `null` = no banner (no verdict, a clean one, or a level the inbox does not
 * know). A released verdict reads "released" whatever its level.
 */
export function messageSecurityBannerState(
  security: MessageSecurity | null | undefined,
): MessageSecurityBannerState | null {
  if (!security) return null;
  if (security.released) return "released";
  return FLAGGED_LEVELS.has(security.level)
    ? (security.level as Exclude<MessageSecurityBannerState, "released">)
    : null;
}

/** Links in a malicious message open only after a confirm. */
export const shouldGuardMessageLinks = (security: MessageSecurity | null | undefined): boolean =>
  messageSecurityBannerState(security) === "malicious";

/**
 * The message's `security` after a release / block-sender answered with the
 * verdict detail. The detail's `level` is nullable — keep the message's own then.
 */
export function securityFromVerdict(
  verdict: MailSecurityVerdictDetail,
  previous: MessageSecurity | null | undefined,
): MessageSecurity {
  return {
    verdict_uuid: verdict.uuid,
    level: verdict.level ?? previous?.level ?? "caution",
    categories: verdict.categories ?? previous?.categories ?? [],
    action_taken: verdict.action_taken,
    enforced: verdict.enforced,
    released: Boolean(verdict.released_at),
  };
}

/**
 * `mail_security_verdict` → the message's `security`. `null` for a payload
 * without the ids / level it needs (a malformed or future shape is dropped,
 * not filed half-empty). The event carries no `released` — a fresh verdict is not.
 */
export function verdictEventToSecurity(
  payload: MailSecurityVerdictNotification | null | undefined,
): { grantUuid: string; messageId: string; security: MessageSecurity } | null {
  const data = payload?.data;
  if (!payload?.grant_uuid || !data?.uuid || !data.message_id || !data.level) return null;
  return {
    grantUuid: payload.grant_uuid,
    messageId: data.message_id,
    security: {
      verdict_uuid: data.uuid,
      level: data.level,
      categories: data.categories ?? [],
      action_taken: data.action_taken ?? "none",
      enforced: data.enforced ?? false,
      released: false,
    },
  };
}

/**
 * One thread-messages page with `messageId`'s `security` replaced. Returns the
 * SAME reference when the message is not in it (TanStack then skips the
 * re-render) — and for an absent page.
 */
export function patchMessageSecurity<T extends ListEmailMessagesResponse | undefined>(
  page: T,
  messageId: string,
  security: MessageSecurity | null,
): T {
  if (!page) return page;
  const index = page.messages.findIndex((message) => message.id === messageId);
  if (index === -1) return page;
  const messages = page.messages.slice();
  messages[index] = { ...messages[index]!, security };
  return { ...page, messages };
}

/**
 * "Report as phishing" answered 202: `reported` = filed against the message's
 * verdict now; `queued` = the message is not scanned yet, the report waits for it.
 */
export function reportPhishingToastMessage(status: string | null | undefined): string {
  return status === "queued"
    ? "Report received. It will be filed as soon as this message has been scanned."
    : "Reported as phishing. Thanks — this helps mail security catch the next one.";
}
