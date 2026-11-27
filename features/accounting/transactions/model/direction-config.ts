import { ArrowDownLeft, ArrowUpRight, type LucideIcon } from "lucide-react";

import { TransactionDirection } from "@/shared/api/generated/models";

export interface DirectionBadgeConfig {
  label: string;
  /** Tailwind classes for an outline badge (border + bg + text). */
  className: string;
  /** Leading icon for the badge. */
  icon: LucideIcon;
}

const EMERALD = "border-emerald-200 bg-emerald-50 text-emerald-700";
const ROSE = "border-rose-200 bg-rose-50 text-rose-700";

/** Money flow direction: income (in) vs expense (out). */
export const TRANSACTION_DIRECTION_CONFIG: Record<TransactionDirection, DirectionBadgeConfig> = {
  [TransactionDirection.in]: { label: "Income", className: EMERALD, icon: ArrowDownLeft },
  [TransactionDirection.out]: { label: "Expense", className: ROSE, icon: ArrowUpRight },
};
