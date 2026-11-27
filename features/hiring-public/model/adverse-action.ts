/**
 * The candidate's adverse action notice page (`/hiring/adverse-actions/{token}`,
 * FCRA): what the backend's `PublicNoticePage` means for the reader. Pure — the
 * page and its tests read the same answers.
 */
import { z } from "zod";

import type { PublicAgency, PublicNoticePage } from "@/shared/api/generated/models";

export type NoticeKind = "pre_adverse" | "final";

/** `kind` is typed as a plain string; anything unknown reads as the pre-adverse notice (no decision claimed). */
export const noticeKind = (page: Pick<PublicNoticePage, "kind">): NoticeKind =>
  page.kind === "final" ? "final" : "pre_adverse";

/**
 * Where this notice stands, for the explanation at the top of the page:
 * - `waiting` — pre-adverse, no decision yet, the dispute window is open (`waiting_until`);
 * - `paused` — pre-adverse, a dispute is on file and the decision is on hold
 *   (`waiting_until` is stale while paused: the backend extends it on resume);
 * - `closed` — a pre-adverse link whose process has since ended (final notice sent
 *   separately, or cancelled): its link stays valid, nothing to do here;
 * - `final` — the final adverse action notice: the decision was made.
 */
export type NoticeState = "waiting" | "paused" | "closed" | "final";

export function noticeState(
  page: Pick<PublicNoticePage, "kind" | "status" | "dispute_open">,
): NoticeState {
  if (noticeKind(page) === "final") return "final";
  if (page.dispute_open) return "paused";
  if (page.status === "final_sent" || page.status === "cancelled") return "closed";
  return "waiting";
}

/**
 * A dispute sent earlier that the company has since looked into and resumed the
 * clock on: `disputed_at` stays set after a resume while `dispute_open` goes false.
 */
export const hadResolvedDispute = (
  page: Pick<PublicNoticePage, "kind" | "status" | "dispute_open" | "disputed_at">,
): boolean => Boolean(page.disputed_at) && noticeState(page) === "waiting";

/** An agency with at least one detail to show. */
export const visibleAgencies = (agencies: PublicAgency[] | undefined): PublicAgency[] =>
  (agencies ?? []).filter(
    (agency) => agency.name || agency.address || agency.phone || agency.website,
  );

/** "www.example.com" → "https://www.example.com"; a value with a scheme stays as it is. */
export function websiteHref(value: string): string {
  const trimmed = value.trim();
  return /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/** "(800) 555-0100" → "tel:8005550100" — digits and a leading + only. */
export function phoneHref(value: string): string {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  return `tel:${trimmed.startsWith("+") ? "+" : ""}${digits}`;
}

/** The backend caps the note at 4000 characters. */
export const DISPUTE_NOTE_MAX = 4000;

export const disputeSchema = z.object({
  note: z
    .string()
    .trim()
    .max(DISPUTE_NOTE_MAX, `Keep it under ${DISPUTE_NOTE_MAX.toLocaleString("en-US")} characters.`),
});

export type DisputeValues = z.infer<typeof disputeSchema>;

/** An empty note stays out of the request (`note` is optional). */
export const toDisputeBody = ({ note }: DisputeValues): { note?: string } => {
  const trimmed = note.trim();
  return trimmed ? { note: trimmed } : {};
};

/** The saved file's name — `Content-Disposition` is not readable cross-origin. */
export const noticePdfFilename = (page: Pick<PublicNoticePage, "kind">): string =>
  noticeKind(page) === "final" ? "adverse-action-notice.pdf" : "pre-adverse-action-notice.pdf";
