/**
 * Label + accent maps for every EDI status enum. Kept as separate maps per
 * enum — never collapsed into one "status" concept, since e.g. a document's
 * four tracks (validation/delivery/acknowledgment/processing) are genuinely
 * independent and a FAILED delivery next to an ACCEPTED acknowledgment is a
 * legal state.
 */
import {
  EdiAcknowledgmentStatus,
  EdiDeliveryStatus,
  EdiPartnerStatus,
  EdiProcessingStatus,
  EdiRelationshipStatus,
  EdiSetupRequestStatus,
  EdiTenderPurpose,
  EdiTenderStatus,
  EdiTransactionType,
  EdiValidationStatus,
} from "@/shared/api/generated/models";

const emerald = "border-emerald-500/40 text-emerald-700 dark:text-emerald-400";
const amber = "border-amber-500/40 text-amber-700 dark:text-amber-400";
const rose = "border-rose-500/40 text-rose-700 dark:text-rose-400";
const sky = "border-sky-500/40 text-sky-700 dark:text-sky-400";
const slate = "border-line text-label-tertiary";

/* ------------------------------------------------------------- Tenders */

export const TENDER_STATUS_LABELS: Record<EdiTenderStatus, string> = {
  [EdiTenderStatus.pending]: "Pending",
  [EdiTenderStatus.accepted]: "Accepted",
  [EdiTenderStatus.declined]: "Declined",
  [EdiTenderStatus.countered]: "Countered",
  [EdiTenderStatus.expired]: "Expired",
  [EdiTenderStatus.superseded]: "Superseded",
  [EdiTenderStatus.failed]: "Failed",
};

export const TENDER_STATUS_ACCENTS: Record<EdiTenderStatus, string> = {
  [EdiTenderStatus.pending]: amber,
  [EdiTenderStatus.accepted]: emerald,
  [EdiTenderStatus.declined]: rose,
  [EdiTenderStatus.countered]: sky,
  [EdiTenderStatus.expired]: slate,
  [EdiTenderStatus.superseded]: slate,
  [EdiTenderStatus.failed]: rose,
};

export const TENDER_PURPOSE_LABELS: Record<EdiTenderPurpose, string> = {
  [EdiTenderPurpose.original]: "Original",
  [EdiTenderPurpose.update]: "Update",
  [EdiTenderPurpose.cancellation]: "Cancellation",
};

/** Tenders still awaiting or open to a decision — the dispatcher worklist. */
export const OPEN_TENDER_STATUSES: EdiTenderStatus[] = [
  EdiTenderStatus.pending,
  EdiTenderStatus.countered,
];

/* ------------------------------------------------------ Setup requests */

export const SETUP_REQUEST_STATUS_LABELS: Record<EdiSetupRequestStatus, string> = {
  [EdiSetupRequestStatus.requested]: "Requested",
  [EdiSetupRequestStatus.in_review]: "In review",
  [EdiSetupRequestStatus.in_setup]: "In setup",
  [EdiSetupRequestStatus.testing]: "Testing",
  [EdiSetupRequestStatus.live]: "Live",
  [EdiSetupRequestStatus.rejected]: "Rejected",
  [EdiSetupRequestStatus.cancelled]: "Cancelled",
};

export const SETUP_REQUEST_STATUS_ACCENTS: Record<EdiSetupRequestStatus, string> = {
  [EdiSetupRequestStatus.requested]: slate,
  [EdiSetupRequestStatus.in_review]: amber,
  [EdiSetupRequestStatus.in_setup]: amber,
  [EdiSetupRequestStatus.testing]: sky,
  [EdiSetupRequestStatus.live]: emerald,
  [EdiSetupRequestStatus.rejected]: rose,
  [EdiSetupRequestStatus.cancelled]: slate,
};

/** The happy-path ladder, in order — `rejected`/`cancelled` are off-ladder exits. */
export const SETUP_REQUEST_LADDER: EdiSetupRequestStatus[] = [
  EdiSetupRequestStatus.requested,
  EdiSetupRequestStatus.in_review,
  EdiSetupRequestStatus.in_setup,
  EdiSetupRequestStatus.testing,
  EdiSetupRequestStatus.live,
];

export const TERMINAL_SETUP_REQUEST_STATUSES: EdiSetupRequestStatus[] = [
  EdiSetupRequestStatus.rejected,
  EdiSetupRequestStatus.cancelled,
  EdiSetupRequestStatus.live,
];

/** Still editable/cancellable by the requester — `live`/`rejected`/`cancelled` are terminal. */
export const isOpenSetupRequestStatus = (status: EdiSetupRequestStatus): boolean =>
  !TERMINAL_SETUP_REQUEST_STATUSES.includes(status);

/* ------------------------------------------------- Document ledger tracks */
/* First three mirror Orderful verbatim (UPPERCASE); processing_status is ours (lowercase). */

export const VALIDATION_STATUS_LABELS: Record<EdiValidationStatus, string> = {
  [EdiValidationStatus.PROCESSING]: "Processing",
  [EdiValidationStatus.VALID]: "Valid",
  [EdiValidationStatus.INVALID]: "Invalid",
};

export const VALIDATION_STATUS_ACCENTS: Record<EdiValidationStatus, string> = {
  [EdiValidationStatus.PROCESSING]: slate,
  [EdiValidationStatus.VALID]: emerald,
  [EdiValidationStatus.INVALID]: rose,
};

export const DELIVERY_STATUS_LABELS: Record<EdiDeliveryStatus, string> = {
  [EdiDeliveryStatus.PENDING]: "Pending",
  [EdiDeliveryStatus.SENT]: "Sent",
  [EdiDeliveryStatus.DELIVERED]: "Delivered",
  [EdiDeliveryStatus.FAILED]: "Failed",
};

export const DELIVERY_STATUS_ACCENTS: Record<EdiDeliveryStatus, string> = {
  [EdiDeliveryStatus.PENDING]: slate,
  [EdiDeliveryStatus.SENT]: amber,
  [EdiDeliveryStatus.DELIVERED]: emerald,
  [EdiDeliveryStatus.FAILED]: rose,
};

export const ACKNOWLEDGMENT_STATUS_LABELS: Record<EdiAcknowledgmentStatus, string> = {
  [EdiAcknowledgmentStatus.NOT_ACKNOWLEDGED]: "Not acknowledged",
  [EdiAcknowledgmentStatus.ACCEPTED]: "Accepted",
  [EdiAcknowledgmentStatus.REJECTED]: "Rejected",
  [EdiAcknowledgmentStatus.OVERDUE]: "Overdue",
  [EdiAcknowledgmentStatus.ACCEPTED_WITH_ERRORS]: "Accepted (errors)",
};

export const ACKNOWLEDGMENT_STATUS_ACCENTS: Record<EdiAcknowledgmentStatus, string> = {
  [EdiAcknowledgmentStatus.NOT_ACKNOWLEDGED]: slate,
  [EdiAcknowledgmentStatus.ACCEPTED]: emerald,
  [EdiAcknowledgmentStatus.REJECTED]: rose,
  [EdiAcknowledgmentStatus.OVERDUE]: amber,
  [EdiAcknowledgmentStatus.ACCEPTED_WITH_ERRORS]: amber,
};

export const PROCESSING_STATUS_LABELS: Record<EdiProcessingStatus, string> = {
  [EdiProcessingStatus.received]: "Received",
  [EdiProcessingStatus.queued]: "Queued",
  [EdiProcessingStatus.parsed]: "Parsed",
  [EdiProcessingStatus.applied]: "Applied",
  [EdiProcessingStatus.blocked]: "Blocked",
  [EdiProcessingStatus.failed]: "Failed",
  [EdiProcessingStatus.ignored]: "Ignored",
};

export const PROCESSING_STATUS_ACCENTS: Record<EdiProcessingStatus, string> = {
  [EdiProcessingStatus.received]: slate,
  [EdiProcessingStatus.queued]: slate,
  [EdiProcessingStatus.parsed]: amber,
  [EdiProcessingStatus.applied]: emerald,
  [EdiProcessingStatus.blocked]: amber,
  [EdiProcessingStatus.failed]: rose,
  [EdiProcessingStatus.ignored]: slate,
};

/** Retryable from the ledger's own worklist (`processing_status:failed`/`blocked`). */
export const RETRYABLE_PROCESSING_STATUSES: EdiProcessingStatus[] = [
  EdiProcessingStatus.failed,
  EdiProcessingStatus.blocked,
];

/* ------------------------------------------------------------- Partners */

export const PARTNER_STATUS_LABELS: Record<EdiPartnerStatus, string> = {
  [EdiPartnerStatus.active]: "Active",
  [EdiPartnerStatus.inactive]: "Inactive",
};

/**
 * How a partner's switch reads on the Partners board card (Figma 3435:42614).
 * The operator's word there is "Connected", not "Active" — the card answers
 * "can we trade with them", where the drawer and the patch dialog are setting
 * our own on/off switch and say so.
 */
export const PARTNER_CONNECTION_LABELS: Record<EdiPartnerStatus, string> = {
  [EdiPartnerStatus.active]: "Connected",
  [EdiPartnerStatus.inactive]: "Disconnected",
};

export const PARTNER_STATUS_ACCENTS: Record<EdiPartnerStatus, string> = {
  [EdiPartnerStatus.active]: emerald,
  [EdiPartnerStatus.inactive]: slate,
};

export const RELATIONSHIP_STATUS_LABELS: Record<EdiRelationshipStatus, string> = {
  [EdiRelationshipStatus.BLOCKED]: "Blocked",
  [EdiRelationshipStatus.PENDING]: "Pending",
  [EdiRelationshipStatus.SETUP]: "Setup",
  [EdiRelationshipStatus.TEST]: "Test",
  [EdiRelationshipStatus.READY]: "Ready",
  [EdiRelationshipStatus.LIVE]: "Live",
};

export const RELATIONSHIP_STATUS_ACCENTS: Record<EdiRelationshipStatus, string> = {
  [EdiRelationshipStatus.BLOCKED]: rose,
  [EdiRelationshipStatus.PENDING]: slate,
  [EdiRelationshipStatus.SETUP]: amber,
  [EdiRelationshipStatus.TEST]: sky,
  [EdiRelationshipStatus.READY]: emerald,
  [EdiRelationshipStatus.LIVE]: emerald,
};

/* --------------------------------------------------------- Transaction type */

export const TRANSACTION_TYPE_LABELS: Record<EdiTransactionType, string> = {
  [EdiTransactionType.NUMBER_204]: "204 · Tender",
  [EdiTransactionType.NUMBER_990]: "990 · Response",
  [EdiTransactionType.NUMBER_214]: "214 · Status",
  [EdiTransactionType.NUMBER_210]: "210 · Invoice",
};
