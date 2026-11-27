export interface ClaimStateOption {
  value: string;
  label: string;
  color: string;
}

/**
 * `open` | `closed` | `reopened` (BAC-563 #1). How a claim ended is its
 * `outcome_result`, never a status; only Close / Reopen change it.
 */
export const CLAIM_STATUS_OPTIONS: ClaimStateOption[] = [
  { value: "open", label: "Open", color: "#f59e0b" },
  { value: "closed", label: "Closed", color: "#4b5563" },
  { value: "reopened", label: "Reopened", color: "#8b5cf6" },
];

export const CLAIM_STAGE_OPTIONS: ClaimStateOption[] = [
  { value: "new", label: "New", color: "#6b7280" },
  { value: "under_review", label: "Under review", color: "#f59e0b" },
  { value: "submitted_to_carrier", label: "Submitted to insurer", color: "#105293" },
  { value: "investigation", label: "Investigation", color: "#e97316" },
  { value: "negotiation", label: "Negotiation", color: "#8b5cf6" },
  { value: "litigation", label: "Litigation", color: "#ef4444" },
  { value: "settlement", label: "Settlement", color: "#0ea5e9" },
  { value: "closed", label: "Closed", color: "#4b5563" },
];

/** The cargo clock's `chip` as the board's dot + label, in the stage palette. */
export const CARGO_CLOCK_CHIP_OPTIONS: ClaimStateOption[] = [
  { value: "on_time", label: "On time", color: "#6b7280" },
  { value: "due_soon", label: "Due soon", color: "#f59e0b" },
  { value: "late", label: "Late", color: "#ef4444" },
];

export const getClaimStatusColor = (value: string) =>
  CLAIM_STATUS_OPTIONS.find((s) => s.value === value)?.color ?? "#6b7280";

export const getClaimStatusLabel = (value: string) =>
  CLAIM_STATUS_OPTIONS.find((s) => s.value === value)?.label ?? value;

export const getClaimStageColor = (value: string) =>
  CLAIM_STAGE_OPTIONS.find((s) => s.value === value)?.color ?? "#6b7280";

export const getClaimStageLabel = (value: string) =>
  CLAIM_STAGE_OPTIONS.find((s) => s.value === value)?.label ?? value;
