import type { StatTrendCardProps } from "@/shared/ui";
import type { ClaimKpiCards } from "@/features/claims";
import type { InspectionRow } from "@/features/inspection";

/** Balance, closed claims, open claims, clean inspections — always all four. */
export type SafetyKpiCards = [
  StatTrendCardProps,
  StatTrendCardProps,
  StatTrendCardProps,
  StatTrendCardProps,
];

/**
 * The four-card strip atop the Safety tab (Figma 1578:116503): the shared
 * three-card claim read-out this tab has in common with the truck page's Claims
 * tab, plus the inspections card only this tab adds.
 *
 * The claim cards arrive already built (`buildClaimKpis` in `@/features/claims`)
 * rather than being derived here — that keeps this module free of runtime
 * imports, and there is only one definition of what "Balance" means.
 *
 * "Clean Inspections" counts the inspections that explicitly recorded no
 * violation — one still awaiting that verdict (`violation_found` unset) is
 * neither clean nor dirty, so it only shows up in the caption's total.
 */
export const buildSafetyKpis = (
  claimKpis: ClaimKpiCards,
  inspections: InspectionRow[],
): SafetyKpiCards => {
  const clean = inspections.filter((inspection) => inspection.raw.violation_found === false);

  return [
    ...claimKpis,
    {
      label: "Clean Inspections",
      value: String(clean.length),
      trend: {
        label: `of ${inspections.length} ${inspections.length === 1 ? "inspection" : "inspections"}`,
        direction: "none",
        tone: "muted",
      },
    },
  ];
};
