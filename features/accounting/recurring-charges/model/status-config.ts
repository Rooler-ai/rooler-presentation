export interface StatusBadgeConfig {
  label: string;
  className: string;
  /** Hex dot color for the dot+label status display. */
  dotColor: string;
}

/**
 * The lifecycle collapsed to a boolean: the backend dropped
 * `RecurringDeductionStatus` (active / paused / cancelled) and the status
 * transition endpoint along with it, leaving `is_active` as the only signal.
 * Deactivating is now an ordinary PATCH, not a transition.
 */
export const RECURRING_CHARGE_ACTIVE_CONFIG: Record<"active" | "inactive", StatusBadgeConfig> = {
  active: {
    label: "Active",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dotColor: "#059669",
  },
  inactive: {
    label: "Inactive",
    className: "border-slate-200 bg-slate-50 text-slate-700",
    dotColor: "#64748b",
  },
};

export const recurringChargeActiveKey = (isActive: boolean): "active" | "inactive" =>
  isActive ? "active" : "inactive";
