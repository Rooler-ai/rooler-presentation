import type { CaseInsuranceRead, InsuranceNoticeRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

/** The case's newest new-hire notice (the backend lists them newest first), or `null`. */
export const latestInsuranceNotice = (
  card: CaseInsuranceRead | undefined,
): InsuranceNoticeRead | null => card?.notices?.[0] ?? null;

/** A notice still in play: a draft, or sent with no decision yet. */
const isOpen = (notice: InsuranceNoticeRead) =>
  (notice.status === "draft" || notice.status === "sent") && !notice.decision;

const joinNames = (names: string[]) =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** Who a sent notice reached — "Dana Whitfield and Luis Romero"; failed deliveries left out. */
const deliveredTo = (notice: InsuranceNoticeRead) =>
  joinNames(
    (notice.recipients ?? [])
      .filter((recipient) => recipient.status !== "failed")
      .map((recipient) => recipient.name || recipient.email || "")
      .filter(Boolean),
  );

/**
 * One line on where a notice stands: "Sent Oct 12, 2026 to Dana Whitfield ·
 * Waiting on the insurer", "Approved by Dana Whitfield on Oct 13, 2026",
 * "Declined Oct 13, 2026: Too many violations", "Draft — review it and send it"…
 */
export function describeInsuranceNotice(notice: InsuranceNoticeRead): string {
  const decider = (notice.decided_by?.name as string | undefined) || null;
  if (notice.decision === "approved") {
    return `Approved${decider ? ` by ${decider}` : ""} on ${formatDate(notice.decided_at)}`;
  }
  if (notice.decision === "declined") {
    const reason = notice.decision_reason ? `: ${notice.decision_reason}` : "";
    return `Declined${decider ? ` by ${decider}` : ""} on ${formatDate(notice.decided_at)}${reason}`;
  }
  switch (notice.status) {
    case "draft":
      return "Draft — review it and send it";
    case "sent": {
      const to = deliveredTo(notice);
      const sent = `Sent ${formatDate(notice.sent_at)}${to ? ` to ${to}` : ""}`;
      return notice.requires_approval ? `${sent} · Waiting on the insurer` : sent;
    }
    case "expired":
      return `Sent ${formatDate(notice.sent_at)} · The link expired with no decision`;
    case "cancelled":
      return "Cancelled";
    default:
      return notice.status;
  }
}

/**
 * The insurance body's lines: who gets the notice (`recipients_note`), where
 * the latest notice stands, and — while nothing is in play — why Send is off
 * (`cannot_send_reason`; "A notice was already sent…" would only repeat the
 * notice line).
 */
export function insuranceNoticeLines(card: CaseInsuranceRead, readOnly: boolean): string[] {
  const notice = latestInsuranceNotice(card);
  const lines = [card.recipients_note];
  if (notice) lines.push(describeInsuranceNotice(notice));
  const settled = notice && (isOpen(notice) || notice.decision === "approved");
  if (!readOnly && !card.can_send && card.cannot_send_reason && !settled) {
    lines.push(card.cannot_send_reason);
  }
  return lines;
}

export interface InsuranceNoticeActions {
  send: boolean;
  /** The notice Resend / Remind / Cancel act on. */
  notice: InsuranceNoticeRead | null;
  resend: boolean;
  remind: boolean;
  cancel: boolean;
}

/**
 * What the recruiter can do from the card, per the backend's rules: Send while
 * `can_send`; Resend a sent notice with no decision; Remind the same, when it
 * asks for approval; Cancel a draft or a sent notice with no decision.
 */
export function insuranceNoticeActions(
  card: CaseInsuranceRead | undefined,
  { canSend, readOnly }: { canSend: boolean; readOnly: boolean },
): InsuranceNoticeActions {
  const notice = latestInsuranceNotice(card);
  if (!card || !canSend || readOnly) {
    return { send: false, notice, resend: false, remind: false, cancel: false };
  }
  const sentUndecided = notice?.status === "sent" && !notice.decision;
  return {
    send: Boolean(card.can_send),
    notice,
    resend: sentUndecided,
    remind: sentUndecided && Boolean(notice?.requires_approval),
    cancel: notice ? isOpen(notice) : false,
  };
}
