import type { IftaReport, IftaStateRow } from "@/shared/api/generated/models";

const num = (value: string | number | null | undefined): number => {
  if (value === null || value === undefined || value === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** `a / b`, `null` when there is nothing to divide by — a card reads "—", never "∞" or 0. */
export const ratio = (a: number, b: number): number | null => (b > 0 ? a / b : null);

/** The report's headline figures — the backend sends gallons and miles; cost and purchases are summed from the states. */
export interface IftaReportTotals {
  gallons: number;
  miles: number | null;
  fuelCost: number;
  purchases: number;
  /** Miles per gallon over the period; `null` without gallons or miles. */
  mpg: number | null;
  /** Average price paid per gallon; `null` without gallons. */
  pricePerGallon: number | null;
  /** The jurisdictions fuel was bought in. */
  states: number;
}

export const iftaReportTotals = (report: IftaReport | undefined): IftaReportTotals | null => {
  if (!report) return null;
  const states = report.by_state ?? [];
  const gallons = num(report.total_gallons);
  const miles =
    report.total_miles === null || report.total_miles === undefined
      ? null
      : num(report.total_miles);
  const fuelCost = states.reduce((sum, row) => sum + num(row.fuel_cost), 0);
  const purchases = states.reduce((sum, row) => sum + (row.transaction_count ?? 0), 0);
  return {
    gallons,
    miles,
    fuelCost,
    purchases,
    mpg: miles === null ? null : ratio(miles, gallons),
    pricePerGallon: ratio(fuelCost, gallons),
    states: states.length,
  };
};

/** A jurisdiction's row with its share of the gallons and the price paid there. */
export interface IftaStateLine {
  state: string;
  gallons: number;
  fuelCost: number;
  purchases: number;
  /** Of the report's gallons, 0–100; `null` when the report has none. */
  sharePct: number | null;
  pricePerGallon: number | null;
}

/** The state rows, the biggest buyer first, each with its share and price. */
export const iftaStateLines = (
  rows: readonly IftaStateRow[] | null | undefined,
  totalGallons: number,
): IftaStateLine[] =>
  (rows ?? [])
    .map((row) => {
      const gallons = num(row.gallons);
      const fuelCost = num(row.fuel_cost);
      return {
        state: row.state,
        gallons,
        fuelCost,
        purchases: row.transaction_count ?? 0,
        sharePct: totalGallons > 0 ? (gallons / totalGallons) * 100 : null,
        pricePerGallon: ratio(fuelCost, gallons),
      };
    })
    .sort((a, b) => b.gallons - a.gallons);
