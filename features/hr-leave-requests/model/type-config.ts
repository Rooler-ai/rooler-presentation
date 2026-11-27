import { LeaveRequestStatus, LeaveType } from "./types";

/** Human-readable labels for the leave type enum. */
export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  [LeaveType.vacation]: "Vacation",
  [LeaveType.sick]: "Sick",
  [LeaveType.personal]: "Personal",
  [LeaveType.unpaid]: "Unpaid",
  [LeaveType.other]: "Other",
};

/** Label + badge classes for each leave request status. */
export const LEAVE_STATUS_CONFIG: Record<LeaveRequestStatus, { label: string; className: string }> =
  {
    [LeaveRequestStatus.pending]: {
      label: "Pending",
      className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    },
    [LeaveRequestStatus.approved]: {
      label: "Approved",
      className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    },
    [LeaveRequestStatus.rejected]: {
      label: "Rejected",
      className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    },
    [LeaveRequestStatus.cancelled]: {
      label: "Cancelled",
      className: "bg-muted text-muted-foreground",
    },
  };

export const LEAVE_TRUCK_PLAN_LABELS: Record<string, string> = {
  keeps_truck: "Keeps the truck",
  drop_at_yard: "Drops it at the yard",
  truck_reassigned: "Truck reassigned",
};

/** Label + badge classes for each `phase` the API gives an approved leave. */
export const LEAVE_PHASE_CONFIG: Record<string, { label: string; className: string }> = {
  upcoming: { label: "Upcoming", className: "bg-surface-secondary text-label-secondary" },
  active: { label: "On leave", className: "bg-primary/10 text-primary" },
  ended: { label: "Ended", className: "bg-muted text-muted-foreground" },
  converted: { label: "Separation", className: "bg-muted text-muted-foreground" },
};

export const SEPARATION_KIND_LABELS: Record<string, string> = {
  voluntary: "Voluntary",
  involuntary: "Involuntary",
  contract_ended: "Contract ended",
  other: "Other",
};

export const REHIRE_ELIGIBILITY_LABELS: Record<string, string> = {
  eligible: "Eligible",
  eligible_after: "Eligible after a date",
  not_eligible: "Not eligible",
  review: "Needs review",
};
