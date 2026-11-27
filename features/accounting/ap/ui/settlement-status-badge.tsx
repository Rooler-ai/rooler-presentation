import type { DriverPayrollLineStatus } from "@/shared/api/generated/models";

import { DRIVER_PAYROLL_LINE_STATUS_CONFIG } from "../model/status-config";
import { ApStatusBadge } from "./ap-status-badge";

export function SettlementStatusBadge({ status }: { status: DriverPayrollLineStatus }) {
  const config = DRIVER_PAYROLL_LINE_STATUS_CONFIG[status];
  return (
    <ApStatusBadge
      label={config.label}
      className={config.textClassName}
      showCheck={config.showCheck}
    />
  );
}
