import type { UnitCoverageNotice, UnitCoverageStatus } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

/**
 * A unit (truck or trailer) on the company's insurance coverages (§55,
 * `GET /{trucks|trailers}/{uuid}/insurance/coverages`): where it stands, the
 * line under each coverage and where Fleet · Insurance opens for it.
 */

/** A notice still in play — drafted, sent or waiting on the insurer (not confirmed / cancelled). */
export const isOpenInsuranceNotice = (
  notice: UnitCoverageNotice | null | undefined,
): notice is UnitCoverageNotice =>
  Boolean(notice) && notice?.status !== "confirmed" && notice?.status !== "cancelled";

/**
 * Fleet · Insurance for this unit: the Notices tab while any of its coverages
 * has an open notice (that's what needs doing), else the Policies tab. The
 * Policies tab is shown only to a member who can read the coverages
 * (`canReadCoverages`: `claim:read` or `fleet_insurance:read`) — without that
 * the link goes to Notices instead of a tab the page would hide.
 */
export const insuranceBoardHref = (
  coverages: readonly UnitCoverageStatus[] | undefined,
  { canReadCoverages }: { canReadCoverages: boolean },
): string =>
  `/fleet/insurance?tab=${
    canReadCoverages && !coverages?.some((item) => isOpenInsuranceNotice(item.notice))
      ? "policies"
      : "notices"
  }`;

/** One policy's own page in Fleet · Insurance. */
export const insurancePolicyHref = (policyUuid: string): string =>
  `/fleet/insurance/policies/${encodeURIComponent(policyUuid)}`;

export type InsuranceStatusTone = "ok" | "warn" | "bad" | "muted";

/** The status pill's outline + text colour per tone. */
export const INSURANCE_STATUS_TONE_CLASS: Record<InsuranceStatusTone, string> = {
  ok: "border-accent-green text-accent-green",
  warn: "border-accent-orange text-accent-orange",
  bad: "border-accent-red text-accent-red",
  muted: "text-label-secondary",
};

/**
 * The pill per unit status. A null status (`/insurance/coverages`) and
 * `terms_not_set` (the coverage lookup) both mean the coverage's terms aren't set yet.
 */
export const insuranceStatusPill = (
  status: UnitCoverageStatus["status"] | "terms_not_set",
): { label: string; tone: InsuranceStatusTone } => {
  switch (status) {
    case "listed":
      return { label: "On the policy", tone: "ok" };
    case "all_owned":
      return { label: "Covered (all owned)", tone: "ok" };
    case "pending":
      return { label: "Insurer not told yet", tone: "warn" };
    case "waiting_for_insurer":
      return { label: "Waiting for the insurer", tone: "warn" };
    case "not_listed":
      return { label: "Not on the policy", tone: "bad" };
    case "removed":
      return { label: "Removed", tone: "muted" };
    default:
      return { label: "Set the coverage's terms", tone: "warn" };
  }
};

/** "due Oct 22, 2026 · 3 days left" / "due today" / "due Oct 20, 2026 · 2 days overdue". */
const noticeDueLine = (notice: UnitCoverageNotice): string | null => {
  if (!notice.due_on) return null;
  const due = `due ${formatDate(notice.due_on)}`;
  const days = notice.days_left;
  if (days == null) return due;
  if (days === 0) return "due today";
  const n = Math.abs(days);
  const plural = n === 1 ? "day" : "days";
  return days > 0 ? `${due} · ${n} ${plural} left` : `${due} · ${n} ${plural} overdue`;
};

/**
 * The line under a coverage row: the open notice's message and when it's due;
 * else where the unit was found ("On the schedule seen Oct 1, 2026"); else
 * nothing (the pill says the rest — terms not set, not on the policy…).
 */
export const insuranceCoverageLine = (
  item: UnitCoverageStatus,
): { text: string; overdue: boolean } | null => {
  const notice = item.notice;
  if (isOpenInsuranceNotice(notice)) {
    const parts = [notice.message || null, noticeDueLine(notice)].filter(Boolean);
    return parts.length > 0
      ? { text: parts.join(" · "), overdue: (notice.days_left ?? 0) < 0 }
      : null;
  }
  if (item.status === "listed" && item.schedule?.seen_at) {
    return { text: `On the schedule seen ${formatDate(item.schedule.seen_at)}`, overdue: false };
  }
  return null;
};
