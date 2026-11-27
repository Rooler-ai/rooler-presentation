import { httpStatusOf } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

/** 502 — Nylas / the mail provider refused the change; nothing was written. */
export const MAIL_PROVIDER_REFUSED_MESSAGE =
  "Your mail provider refused the change. Nothing was changed — it's safe to try again.";

/** 409 on a verdict action — already done, or the mailbox lost its connection. */
export const MAIL_SECURITY_CONFLICT_MESSAGE =
  "This message was already handled, or its mailbox is disconnected. Reconnect the mailbox under Settings › Integrations and try again.";

/** 409 on a list create — the sender or domain is already listed. */
export const MAIL_SECURITY_DUPLICATE_ENTRY_MESSAGE = "This sender is already on the list.";

/** 409 on deleting a `partner_seed` org entry. */
export const MAIL_SECURITY_PARTNER_ENTRY_MESSAGE =
  "This entry comes from your brokers, vendors and contacts. Remove the partner instead.";

/** 403 on `block-sender` with `scope: "org"` without `mail_security:manage`. */
export const MAIL_SECURITY_ORG_SCOPE_FORBIDDEN_MESSAGE =
  "Only an admin can block a sender for the whole organization.";

export type MailSecurityErrorContext =
  /** release / report (409 = already done or reconnect). */
  | "verdict-action"
  /** block-sender (409 as above; 403 = org scope without `mail_security:manage`). */
  | "block-sender"
  /** POST a list entry (409 = duplicate). */
  | "list-create"
  /** DELETE an org list entry (409 = partner-seeded). */
  | "org-list-delete"
  /** Anything else — 409 / 502 keep the generic mapping. */
  | "other";

/**
 * The fallback sentence for a mail security failure, by status and context.
 * `showApiErrorToast` still prefers the backend's own `detail` when it sent a
 * readable one; this only decides what reads when it did not.
 */
export const mailSecurityErrorFallback = (
  error: unknown,
  fallback: string,
  context: MailSecurityErrorContext = "other",
): string => {
  const status = httpStatusOf(error);
  if (status === 502) return MAIL_PROVIDER_REFUSED_MESSAGE;
  if (status === 409) {
    if (context === "list-create") return MAIL_SECURITY_DUPLICATE_ENTRY_MESSAGE;
    if (context === "org-list-delete") return MAIL_SECURITY_PARTNER_ENTRY_MESSAGE;
    return MAIL_SECURITY_CONFLICT_MESSAGE;
  }
  if (status === 403 && context === "block-sender") {
    return MAIL_SECURITY_ORG_SCOPE_FORBIDDEN_MESSAGE;
  }
  return fallback;
};

/** `showApiErrorToast` with {@link mailSecurityErrorFallback} — every mail security mutation's `onError`. */
export const showMailSecurityError = (
  error: unknown,
  fallback: string,
  context: MailSecurityErrorContext = "other",
): void => showApiErrorToast(error, mailSecurityErrorFallback(error, fallback, context));
