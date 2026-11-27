import type { ByCompany, DispatchFigures, KpiSnapshot, OperationsFigures } from "../model/types";

/** One range's KPI figures from its summary + its loads funnel. */
export const kpiSnapshot = (
  totals: DispatchFigures,
  operations: OperationsFigures,
): KpiSnapshot => ({
  revenue: totals.revenue,
  rpm: totals.rpm,
  // The summary's KPI path carries no mileage; RPM is gross/miles, so miles
  // fold back out of it (null RPM = nothing to fold, the card shows "—").
  // Rounding noise is invisible at KPI scale.
  miles: totals.rpm ? Math.round(totals.revenue / totals.rpm) : null,
  loads: operations.loads,
});

const NO_LOADS: OperationsFigures = { loads: 0, statuses: [] };

/**
 * The KPI row's per-company split: each company of the summary's breakdown
 * joined with the same company's funnel (a company with no loads in range
 * may be missing from the funnel → 0 loads). `null` when the summary has no
 * breakdown — one company selected.
 */
export const kpiByCompany = (
  totals: ByCompany<DispatchFigures>,
  operations: ByCompany<OperationsFigures>,
): ByCompany<KpiSnapshot> => {
  if (!totals) return null;
  const funnels = new Map(
    (operations ?? []).map((entry) => [entry.company.uuid.toLowerCase(), entry.figures]),
  );
  return totals.map(({ company, figures }) => ({
    company,
    figures: kpiSnapshot(figures, funnels.get(company.uuid.toLowerCase()) ?? NO_LOADS),
  }));
};
