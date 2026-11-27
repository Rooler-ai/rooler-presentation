import type { IftaCompanyReport } from "@/shared/api/generated/models";

/** One carrier's line of the IFTA per-company block. */
export interface IftaCompanyTotals {
  company: IftaCompanyReport["company"];
  totalGallons: string | undefined;
  totalMiles: string | null | undefined;
  /** Summed over the company's jurisdictions — the endpoint sends no company-level cost. */
  fuelCost: number;
  /** Summed over the company's jurisdictions. */
  purchases: number;
}

/**
 * The per-company rows of an IFTA report. IFTA is filed per carrier, so with
 * several companies selected each one's own figures matter more than the
 * selection-wide sum; the backend sends `by_company` for that. Only the
 * gallons and miles are sent per company — cost and purchase count are
 * summed from its `by_state`.
 */
export const iftaCompanyTotals = (
  byCompany: readonly IftaCompanyReport[] | null | undefined,
): IftaCompanyTotals[] =>
  (byCompany ?? []).map((entry) => {
    const states = entry.by_state ?? [];
    return {
      company: entry.company,
      totalGallons: entry.total_gallons,
      totalMiles: entry.total_miles,
      fuelCost: states.reduce((sum, state) => sum + (Number(state.fuel_cost) || 0), 0),
      purchases: states.reduce((sum, state) => sum + (state.transaction_count ?? 0), 0),
    };
  });
