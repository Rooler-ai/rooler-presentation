import type { PayrollRunStatus } from "@/shared/api/generated/models";

import { PAYROLL_RUN_STATUS_CONFIG } from "../model/status-config";
import { ApStatusBadge } from "./ap-status-badge";

export function PayrollRunStatusBadge({ status }: { status: PayrollRunStatus }) {
  const config = PAYROLL_RUN_STATUS_CONFIG[status];
  return (
    <ApStatusBadge
      label={config.label}
      className={config.textClassName}
      showCheck={config.showCheck}
    />
  );
}
