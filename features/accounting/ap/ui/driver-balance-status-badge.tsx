import { StatusBadge } from "@/shared/ui";
import type { BalanceStatus } from "@/shared/api/generated/models";

import { DRIVER_BALANCE_STATUS_CONFIG } from "../model/status-config";

export function DriverBalanceStatusBadge({ status }: { status: BalanceStatus }) {
  const config = DRIVER_BALANCE_STATUS_CONFIG[status];
  return <StatusBadge label={config.label} color={config.dotColor} />;
}
