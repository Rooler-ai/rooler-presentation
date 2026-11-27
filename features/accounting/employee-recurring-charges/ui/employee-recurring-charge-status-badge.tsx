import { StatusBadge } from "@/shared/ui";

import {
  EMPLOYEE_RECURRING_CHARGE_ACTIVE_CONFIG,
  employeeRecurringChargeActiveKey,
} from "../model/status-config";

/** Active / inactive dot + label — the same display as a driver's recurring deduction. */
export function EmployeeRecurringChargeActiveBadge({ isActive }: { isActive: boolean }) {
  const config =
    EMPLOYEE_RECURRING_CHARGE_ACTIVE_CONFIG[employeeRecurringChargeActiveKey(isActive)];
  return <StatusBadge label={config.label} color={config.dotColor} />;
}
