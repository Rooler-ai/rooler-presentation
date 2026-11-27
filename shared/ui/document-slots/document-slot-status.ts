/**
 * A document slot's pill — the four words the design draws on a slot
 * checklist (the candidate rail, Figma 5343:94890; the truck rail): Pending
 * (nothing on file yet), Uploaded, Expiring (within 30 days) and Expired.
 * Each domain maps its backend statuses onto these in its own `lib/`; a word
 * the four don't cover (a truck's "Needs date") passes its own label + tone.
 */
export type DocumentSlotStatus = "pending" | "uploaded" | "expiring" | "expired";

/** The pill's colour: done green, waiting / warning amber, failed red. */
export type DocumentSlotTone = "done" | "waiting" | "warning" | "failed";

export interface DocumentSlotPill {
  label: string;
  tone: DocumentSlotTone;
}

export const DOCUMENT_SLOT_STATUS_PILL: Record<DocumentSlotStatus, DocumentSlotPill> = {
  pending: { label: "Pending", tone: "waiting" },
  uploaded: { label: "Uploaded", tone: "done" },
  expiring: { label: "Expiring", tone: "warning" },
  expired: { label: "Expired", tone: "failed" },
};

/** Text colour per tone (design tokens; the pill itself stays white with a neutral border). */
export const DOCUMENT_SLOT_TONE_CLASS: Record<DocumentSlotTone, string> = {
  done: "text-accent-green",
  waiting: "text-accent-orange",
  warning: "text-accent-orange",
  failed: "text-accent-red",
};
