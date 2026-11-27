import { DRUG_TEST_ARCHIVE_REASONS } from "@/entities/hr-pipeline";
import type { ArchivePreviewRead } from "@/shared/api/generated/models";

/** The Clearinghouse / drug-test reasons — a check-in date, masked without `drug_test:read`. */
export const DRUG_TEST_REASONS = DRUG_TEST_ARCHIVE_REASONS;

/** The backend's neutral line for a masked Clearinghouse / drug-test archive. */
export const MASKED_BECAUSE = "Check in with the recruiter who archived the case";

/** "Re-engaging needs a new full Clearinghouse query" — the note on such a case. */
export const CLEARINGHOUSE_QUERY_NOTE = "Re-engaging needs a new full Clearinghouse query.";

/**
 * The archive dialog's preview as this viewer may read it. `archive-preview`
 * is not masked by the server; the case reads are (the because line becomes
 * the neutral one, no Clearinghouse note). A viewer without `drug_test:read`
 * picking a Clearinghouse / drug-test reason sees what they will read later.
 */
export function previewForViewer(
  preview: ArchivePreviewRead,
  canReadDrugTests: boolean,
): ArchivePreviewRead & { masked: boolean } {
  if (canReadDrugTests || !DRUG_TEST_REASONS.has(preview.reason)) {
    return { ...preview, masked: false };
  }
  return { ...preview, eligible_again_because: MASKED_BECAUSE, check_in: false, masked: true };
}

/** What the preview says about the date, for the line under the reason picker. */
export type PreviewDateKind = "never" | "check_in" | "date" | "off";

export function previewDateKind(preview: ArchivePreviewRead): PreviewDateKind {
  if (preview.never) return "never";
  if (!preview.eligible_again_on) return "off";
  return preview.check_in ? "check_in" : "date";
}

/** Today's local calendar date as `YYYY-MM-DD` (never through UTC). */
export function localIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** A moment's UTC calendar date as `YYYY-MM-DD` — the backend's "today". */
export function utcIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * The earliest eligible-again date a person may pick: the day after today,
 * where today is the later of the viewer's local date and the backend's UTC
 * one (`stamp_on_archive` refuses `eligible_again_on <= now.date()`, `now` in
 * UTC). A US recruiter in the evening is already on UTC's next day, so their
 * local tomorrow would be refused with 422 — the floor is the day after.
 */
export function tomorrowIsoDate(now: Date = new Date()): string {
  const local = localIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const utc = utcIsoDate(
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)),
  );
  // `YYYY-MM-DD` strings order as the dates do.
  return local > utc ? local : utc;
}

/** Snooze lengths, in months (`ResurfaceSnoozeMonths`). */
export const SNOOZE_MONTHS = [3, 6, 12] as const;
export type SnoozeMonths = (typeof SNOOZE_MONTHS)[number];
