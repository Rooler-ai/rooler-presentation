/**
 * Mock content of the Fuel tab awaiting backend data. The KPI strip and both
 * charts moved to the driver-fuel analytics endpoints — only these two cards
 * remain: `driver-fuel-cards` carries no fleet-profit or deadhead figures yet
 * (BAC-311). Swap for the real fields and delete the module when the
 * row grows them.
 */
import type { StatTrendCardProps } from "@/shared/ui";

export const FUEL_KPIS_PENDING_MOCK: StatTrendCardProps[] = [
  {
    label: "Fleet profit",
    valuePrefix: "$",
    value: "24.6k",
    trend: { label: "+8% this month", direction: "up", tone: "positive" },
  },
  {
    label: "Deadhead %",
    value: "12",
    valueUnit: "%",
    trend: { label: "Target < 10%", direction: "none", tone: "negative" },
  },
];
