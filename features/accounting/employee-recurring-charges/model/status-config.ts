export interface EmployeeRecurringChargeActiveConfig {
  label: string;
  /** Dot color of the dot+label status display — a design token, never a raw hex. */
  dotColor: string;
}

/** The charge's only lifecycle signal is `is_active`; pausing is an ordinary PATCH. */
export const EMPLOYEE_RECURRING_CHARGE_ACTIVE_CONFIG: Record<
  "active" | "inactive",
  EmployeeRecurringChargeActiveConfig
> = {
  active: { label: "Active", dotColor: "var(--accent-green)" },
  inactive: { label: "Inactive", dotColor: "var(--label-tertiary)" },
};

export const employeeRecurringChargeActiveKey = (isActive: boolean): "active" | "inactive" =>
  isActive ? "active" : "inactive";
