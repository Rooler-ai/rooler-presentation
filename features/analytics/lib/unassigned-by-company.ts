import type { BreakdownCompany, ByCompany } from "../model/types";

/** One company's unassigned money (no truck): the two totals of the card. */
export interface UnassignedMoneyFigures {
  expenses: number;
  charges: number;
}

type MoneyRow = { company: BreakdownCompany | null; amount: number | null };

/**
 * The unassigned-money card split per company, in first-seen order. The rows
 * carry their company; a row without one (an older backend) is left out of
 * the split — the card's own totals still count it. Missing money is 0, like
 * the card's totals (BAC-331: only FE sums coerce). `null` without companies.
 */
export const unassignedByCompany = (
  expenses: readonly MoneyRow[],
  charges: readonly MoneyRow[],
): ByCompany<UnassignedMoneyFigures> => {
  const byId = new Map<string, { company: BreakdownCompany; figures: UnassignedMoneyFigures }>();
  const add = (row: MoneyRow, key: keyof UnassignedMoneyFigures) => {
    if (!row.company) return;
    const id = row.company.uuid.toLowerCase();
    const entry = byId.get(id) ?? {
      company: row.company,
      figures: { expenses: 0, charges: 0 },
    };
    entry.figures[key] += row.amount ?? 0;
    byId.set(id, entry);
  };
  for (const row of expenses) add(row, "expenses");
  for (const row of charges) add(row, "charges");
  return byId.size ? [...byId.values()] : null;
};
