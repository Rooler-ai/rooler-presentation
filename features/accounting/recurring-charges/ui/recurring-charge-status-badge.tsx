import { StatusBadge } from "@/shared/ui";

import { RECURRING_CHARGE_ACTIVE_CONFIG, recurringChargeActiveKey } from "../model/status-config";

/**
 * Active / inactive pill. The three-state lifecycle (active / paused /
 * cancelled) was dropped backend-side along with its transition endpoint.
 */
export function RecurringChargeActiveBadge({ isActive }: { isActive: boolean }) {
  const config = RECURRING_CHARGE_ACTIVE_CONFIG[recurringChargeActiveKey(isActive)];
  return <StatusBadge label={config.label} color={config.dotColor} />;
}
