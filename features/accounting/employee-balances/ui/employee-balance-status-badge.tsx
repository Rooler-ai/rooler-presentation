import { DRIVER_BALANCE_STATUS_CONFIG } from "@/features/accounting/ap";
import { BalanceStatus } from "@/shared/api/generated/models";
import { StatusBadge } from "@/shared/ui";

import type { EmployeeBalanceStatus } from "../model/employee-balance";

/** The same open / closed dot and wording as a driver balance. */
export const employeeBalanceStatusConfig = (status: EmployeeBalanceStatus) =>
  DRIVER_BALANCE_STATUS_CONFIG[status === "closed" ? BalanceStatus.closed : BalanceStatus.open];

export function EmployeeBalanceStatusBadge({ status }: { status: EmployeeBalanceStatus }) {
  const config = employeeBalanceStatusConfig(status);
  return <StatusBadge label={config.label} color={config.dotColor} />;
}
