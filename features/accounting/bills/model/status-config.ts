import { BillStatus, BillsBatchStatus } from "@/shared/api/generated/models";

export interface StatusBadgeConfig {
  label: string;
  /** Text-color class for the outlined pill badge (Figma 918:35820). */
  pillClassName: string;
  /** Trailing check icon — terminal "done" statuses only. */
  withCheck?: boolean;
  /** Hex dot color for status selects/menus (same palette as the pill). */
  dotColor: string;
}

const PENDING = "text-label-secondary";
const POSTED = "text-accent-blue";
const PAID = "text-accent-green";

const PENDING_DOT = "#84828f";
const POSTED_DOT = "#1f7bd1";
const PAID_DOT = "#25a244";

/** Bill batch lifecycle: pending → posted → paid (void/cancel removed server-side). */
export const BILLS_BATCH_STATUS_CONFIG: Record<BillsBatchStatus, StatusBadgeConfig> = {
  [BillsBatchStatus.pending]: { label: "Pending", pillClassName: PENDING, dotColor: PENDING_DOT },
  [BillsBatchStatus.posted]: { label: "Posted", pillClassName: POSTED, dotColor: POSTED_DOT },
  [BillsBatchStatus.paid]: {
    label: "Paid",
    pillClassName: PAID,
    withCheck: true,
    dotColor: PAID_DOT,
  },
};

/** Bill lifecycle: pending → posted → paid. */
export const BILL_STATUS_CONFIG: Record<BillStatus, StatusBadgeConfig> = {
  [BillStatus.pending]: { label: "Pending", pillClassName: PENDING, dotColor: PENDING_DOT },
  [BillStatus.posted]: { label: "Posted", pillClassName: POSTED, dotColor: POSTED_DOT },
  [BillStatus.paid]: { label: "Paid", pillClassName: PAID, withCheck: true, dotColor: PAID_DOT },
};

/**
 * Transitions surfaced as actions. The server is the source of truth on
 * legality; this only governs which targets we offer. Both a bill and its
 * batch are now reversible one adjacent step at a time — `posted` can retract
 * to `pending` or advance to `paid`, and `paid` can only step back to
 * `posted` (`paid → pending` takes two calls, since each edge unwinds its own
 * work: skipping a step would skip what that step undoes).
 */
export const BILLS_BATCH_NEXT_TRANSITIONS: Record<BillsBatchStatus, BillsBatchStatus[]> = {
  [BillsBatchStatus.pending]: [BillsBatchStatus.posted],
  [BillsBatchStatus.posted]: [BillsBatchStatus.paid, BillsBatchStatus.pending],
  [BillsBatchStatus.paid]: [BillsBatchStatus.posted],
};

export const BILL_NEXT_TRANSITIONS: Record<BillStatus, BillStatus[]> = {
  [BillStatus.pending]: [BillStatus.posted],
  [BillStatus.posted]: [BillStatus.paid, BillStatus.pending],
  [BillStatus.paid]: [BillStatus.posted],
};

/** Delete + header/child edits are pending-only (backend rejects otherwise). */
export const BILLS_BATCH_EDITABLE_STATUSES: BillsBatchStatus[] = [BillsBatchStatus.pending];
export const BILL_EDITABLE_STATUSES: BillStatus[] = [BillStatus.pending];

export const isBillsBatchEditable = (status: BillsBatchStatus): boolean =>
  BILLS_BATCH_EDITABLE_STATUSES.includes(status);
export const isBillEditable = (status: BillStatus): boolean =>
  BILL_EDITABLE_STATUSES.includes(status);
