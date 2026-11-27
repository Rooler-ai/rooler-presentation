import type { CitationAction, CitationRead } from "@/shared/api/generated/models";

import type { CitationActionKey } from "./citation-actions";

/**
 * The "Needs review" checks on a ticket's page: one per `review_reasons[]`
 * entry the server sent (counsel Q2 / Q4, the possible duplicate, the court's
 * time zone), each with the buttons its `actions[]` offer. The frontend never
 * decides that a ticket needs review — it only pairs the server's reasons with
 * the server's buttons.
 */
export const REVIEW_REASONS = [
  "possible_duplicate",
  "unclear_charge",
  "suspension_unknown",
  "confirm_on_mvr",
  "court_timezone_needed",
] as const;

export type ReviewReason = (typeof REVIEW_REASONS)[number];

/** The action that answers each reason (`edit` opens Edit ticket for the time zone). */
export const REVIEW_REASON_ACTION: Record<ReviewReason, CitationActionKey> = {
  possible_duplicate: "not_a_duplicate",
  unclear_charge: "decide_seriousness",
  suspension_unknown: "answer_license_action",
  confirm_on_mvr: "confirm_on_mvr",
  court_timezone_needed: "edit",
};

const isReviewReason = (value: string): value is ReviewReason =>
  (REVIEW_REASONS as readonly string[]).includes(value);

export interface TicketReviewItem {
  reason: ReviewReason;
  /** The button that answers it, when the viewer has it. */
  action: CitationAction | null;
}

/**
 * The ticket's review items in a fixed order: every known reason the server
 * listed, plus a check whose action the server lists without its reason (an
 * older response). Unknown reasons are skipped.
 */
export function ticketReviewItems(
  citation: Pick<CitationRead, "review_reasons">,
  actions: ReadonlyMap<CitationActionKey, CitationAction>,
): TicketReviewItem[] {
  const listed = new Set((citation.review_reasons ?? []).filter(isReviewReason));
  if (actions.has("not_a_duplicate")) listed.add("possible_duplicate");
  if (actions.has("decide_seriousness")) listed.add("unclear_charge");
  if (actions.has("answer_license_action")) listed.add("suspension_unknown");
  if (actions.has("confirm_on_mvr")) listed.add("confirm_on_mvr");
  return REVIEW_REASONS.filter((reason) => listed.has(reason)).map((reason) => ({
    reason,
    action: actions.get(REVIEW_REASON_ACTION[reason]) ?? null,
  }));
}
