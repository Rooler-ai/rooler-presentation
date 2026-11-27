import {
  PayrollRunStatus,
  DriverPayrollLineStatus,
  BalanceStatus,
} from "@/shared/api/generated/models";

export interface StatusBadgeConfig {
  label: string;
  /** Tailwind classes for an outline badge (border + bg + text). */
  className: string;
  /** Hex dot color for status selects (same palette as the badge, AR-style). */
  dotColor: string;
  /** Text/icon color for the Figma outline pill (`ApStatusBadge`). */
  textClassName: string;
  /** Trailing check-circle on the outline pill — the "done" states. */
  showCheck?: boolean;
}

const SLATE = "border-slate-200 bg-slate-50 text-slate-700";
// Dot colors mirror the badge palette and match the AR status-select hexes.
const SLATE_DOT = "#64748b";
const BLUE_DOT = "#2563eb";
const EMERALD_DOT = "#059669";
// Outline-pill text colors (Figma "Status" component): green = done, blue = active.
const SLATE_TEXT = "text-label-secondary";
const BLUE_TEXT = "text-blue-600";
const EMERALD_TEXT = "text-emerald-600";
// A run waiting for review reads as "needs attention", not as a quiet default —
// the design-refresh orange (`--accent-orange`, the AP warning colour).
const ORANGE = "border-orange-200 bg-orange-50 text-orange-700";
const ORANGE_DOT = "#f0952b";
const ORANGE_TEXT = "text-accent-orange";

/** Payroll run lifecycle: pending → reviewed → paid (reversible step by step). */
export const PAYROLL_RUN_STATUS_CONFIG: Record<PayrollRunStatus, StatusBadgeConfig> = {
  [PayrollRunStatus.pending]: {
    label: "Pending",
    className: ORANGE,
    dotColor: ORANGE_DOT,
    textClassName: ORANGE_TEXT,
  },
  [PayrollRunStatus.reviewed]: {
    label: "Reviewed",
    className: "border-blue-200 bg-blue-50 text-blue-700",
    dotColor: BLUE_DOT,
    textClassName: BLUE_TEXT,
  },
  [PayrollRunStatus.paid]: {
    label: "Paid",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dotColor: EMERALD_DOT,
    textClassName: EMERALD_TEXT,
    showCheck: true,
  },
};

/** Driver settlement lifecycle: unsettled → settled (recall walks it back). */
export const DRIVER_PAYROLL_LINE_STATUS_CONFIG: Record<DriverPayrollLineStatus, StatusBadgeConfig> =
  {
    [DriverPayrollLineStatus.unsettled]: {
      label: "Unsettled",
      className: SLATE,
      dotColor: SLATE_DOT,
      textClassName: SLATE_TEXT,
    },
    [DriverPayrollLineStatus.settled]: {
      label: "Settled",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      dotColor: EMERALD_DOT,
      textClassName: EMERALD_TEXT,
      showCheck: true,
    },
  };

/**
 * Status transitions surfaced as actions in the run header. The server is the
 * source of truth on legality; this only governs which buttons we *offer*.
 * The lifecycle is fully reversible: paid → reviewed → pending (cancelling a
 * run means walking it back to pending and deleting it — there is no voided).
 */
export const PAYROLL_RUN_NEXT_TRANSITIONS: Record<PayrollRunStatus, PayrollRunStatus[]> = {
  [PayrollRunStatus.pending]: [PayrollRunStatus.reviewed],
  [PayrollRunStatus.reviewed]: [PayrollRunStatus.paid, PayrollRunStatus.pending],
  [PayrollRunStatus.paid]: [PayrollRunStatus.reviewed],
};

/** The lifecycle in order — what makes a transition forward or a retraction. */
export const PAYROLL_RUN_LIFECYCLE: PayrollRunStatus[] = [
  PayrollRunStatus.pending,
  PayrollRunStatus.reviewed,
  PayrollRunStatus.paid,
];

/**
 * Is this move a step back?
 *
 * The lifecycle is reversible, so the same target can be either: `reviewed` is
 * the forward step from `pending` and a retraction from `paid`. The UI splits
 * on this — forward is a button saying "Mark …", back lives in the run's "⋮"
 * menu saying "Retract to …" — so neither can be mistaken for the other.
 */
export const isPayrollRunRetraction = (from: PayrollRunStatus, to: PayrollRunStatus): boolean =>
  PAYROLL_RUN_LIFECYCLE.indexOf(to) < PAYROLL_RUN_LIFECYCLE.indexOf(from);

/**
 * Runs the backend allows soft-deleting. A run is only deletable while
 * `pending` — walk it back down the lifecycle first, then delete.
 */
export const PAYROLL_RUN_DELETABLE_STATUSES: PayrollRunStatus[] = [PayrollRunStatus.pending];

/**
 * Driver settlement transitions offered as buttons. Settled lines are pulled
 * back to unsettled via the dedicated `/recall` endpoint, not `/status`.
 */
export const DRIVER_PAYROLL_LINE_NEXT_TRANSITIONS: Record<
  DriverPayrollLineStatus,
  DriverPayrollLineStatus[]
> = {
  [DriverPayrollLineStatus.unsettled]: [DriverPayrollLineStatus.settled],
  [DriverPayrollLineStatus.settled]: [],
};

/** Statuses that can be recalled back to `unsettled`. */
export const DRIVER_PAYROLL_LINE_RECALLABLE: DriverPayrollLineStatus[] = [
  DriverPayrollLineStatus.settled,
];

/** Driver balance lifecycle: open ↔ closed (Close/Reopen are explicit actions). */
export const DRIVER_BALANCE_STATUS_CONFIG: Record<BalanceStatus, StatusBadgeConfig> = {
  [BalanceStatus.open]: {
    label: "Open",
    className: "border-blue-200 bg-blue-50 text-blue-700",
    dotColor: BLUE_DOT,
    textClassName: BLUE_TEXT,
  },
  [BalanceStatus.closed]: {
    label: "Closed",
    className: SLATE,
    dotColor: SLATE_DOT,
    textClassName: SLATE_TEXT,
  },
};
