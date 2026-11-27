import type { MailSecurityStatsCounts } from "@/shared/api/generated/models";

import {
  MAIL_SECURITY_FLAGGED_LEVELS,
  MAIL_SECURITY_LEVEL_LABELS,
  type MailSecurityFlaggedLevel,
} from "@/entities/mail-security/model/levels";

import { levelCount } from "./stats-series";

/** One week of mail as the page reads it: what was scanned and how it split. */
export type WeekTally = {
  scanned: number;
  flagged: number;
  /** Scanned and not flagged. */
  clean: number;
  levels: Record<MailSecurityFlaggedLevel, number>;
};

export function weekTally(counts: MailSecurityStatsCounts | null | undefined): WeekTally {
  const levels = Object.fromEntries(
    MAIL_SECURITY_FLAGGED_LEVELS.map((level) => [level, levelCount(counts, level)]),
  ) as Record<MailSecurityFlaggedLevel, number>;
  const flagged = counts?.flagged ?? 0;
  // A backend that counts flagged mail it did not count as scanned must not draw a negative strip.
  const scanned = Math.max(counts?.total_scanned ?? 0, flagged);
  return { scanned, flagged, clean: scanned - flagged, levels };
}

const messages = (count: number) => (count === 1 ? "message" : "messages");

/**
 * The week in one line — the answer the page opens with: "2 of 77 messages
 * flagged", "Nothing flagged in 77 messages", "No mail scanned yet".
 */
export function weekHeadline({ scanned, flagged }: WeekTally): string {
  if (scanned === 0) return "No mail scanned yet";
  if (flagged === 0) return `Nothing flagged in ${scanned.toLocaleString()} ${messages(scanned)}`;
  return `${flagged.toLocaleString()} of ${scanned.toLocaleString()} ${messages(scanned)} flagged`;
}

/**
 * What the flagged ones were, the worst first: "2 malicious", "1 malicious,
 * 3 caution". `null` when nothing was flagged (or the backend sent no split).
 */
export function weekLevelsLine({ levels }: WeekTally): string | null {
  const parts = [...MAIL_SECURITY_FLAGGED_LEVELS]
    .reverse()
    .filter((level) => levels[level] > 0)
    .map(
      (level) =>
        `${levels[level].toLocaleString()} ${MAIL_SECURITY_LEVEL_LABELS[level].toLowerCase()}`,
    );
  return parts.length ? parts.join(", ") : null;
}
