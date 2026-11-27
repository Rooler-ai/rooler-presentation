import type { ExpenseBreakdown, SalaryReportRow } from "@/shared/api/generated/models";

import { sumCents, toCents } from "@/shared/lib/money-cents";

/** The money columns of the salary report, in screen order. */
export const SALARY_MONEY_COLUMNS = [
  "beginning",
  "earnings",
  "otherPay",
  "deductions",
  "expenses",
  "netPay",
  "accrual",
  "paid",
  "ending",
] as const;

export type SalaryMoneyColumn = (typeof SALARY_MONEY_COLUMNS)[number];

export type SalaryMoney = Record<SalaryMoneyColumn, number>;

/** One report row with its screen columns worked out, in cents. */
export interface SalaryReportLine {
  /** A driver has one row per company. */
  id: string;
  row: SalaryReportRow;
  money: SalaryMoney;
}

/**
 * The screen columns of a row. Two are sums of API fields: "Earnings" is trip
 * earnings plus accessories, "Paid" is what was paid on this range's
 * statements plus what was paid on the beginning balance.
 */
export const salaryMoney = (row: SalaryReportRow): SalaryMoney => ({
  beginning: toCents(row.beginning_balance),
  earnings: sumCents(row.earnings, row.accessories),
  otherPay: toCents(row.other_pay),
  deductions: toCents(row.deductions),
  expenses: toCents(row.expenses_total),
  netPay: toCents(row.net_pay),
  accrual: toCents(row.accrual),
  paid: sumCents(row.paid, row.paid_on_beginning),
  ending: toCents(row.ending_balance),
});

export const salaryReportLines = (
  rows: readonly SalaryReportRow[] | null | undefined,
): SalaryReportLine[] =>
  (rows ?? []).map((row) => ({
    id: `${row.company.uuid}:${row.driver.uuid}`,
    row,
    money: salaryMoney(row),
  }));

/** Rows whose driver or company name contains the search text. */
export const filterSalaryLines = <T extends { row: Pick<SalaryReportRow, "driver" | "company"> }>(
  lines: readonly T[],
  search: string,
): T[] => {
  const needle = search.trim().toLowerCase();
  if (!needle) return [...lines];
  return lines.filter(
    ({ row }) =>
      row.driver.full_name.toLowerCase().includes(needle) ||
      row.company.name.toLowerCase().includes(needle),
  );
};

/** The totals row: every money column summed over the given rows. */
export const salaryReportTotals = (lines: readonly SalaryReportLine[]): SalaryMoney => {
  const totals = Object.fromEntries(SALARY_MONEY_COLUMNS.map((key) => [key, 0])) as SalaryMoney;
  for (const line of lines) {
    for (const key of SALARY_MONEY_COLUMNS) totals[key] += line.money[key];
  }
  return totals;
};

const EXPENSE_LABELS: readonly (readonly [keyof ExpenseBreakdown, string])[] = [
  ["fuel", "Fuel"],
  ["toll", "Tolls"],
  ["work_orders", "Work orders"],
  ["claims", "Claims"],
  ["inspections", "Inspections"],
];

/** What an expense total is made of — the non-zero buckets only. */
export const expenseParts = (
  expenses: ExpenseBreakdown | null | undefined,
): { label: string; cents: number }[] =>
  EXPENSE_LABELS.map(([key, label]) => ({ label, cents: toCents(expenses?.[key]) })).filter(
    (part) => part.cents !== 0,
  );
