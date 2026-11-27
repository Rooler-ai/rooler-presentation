import type { SalaryPayoutReport, SalaryPayoutStatement } from "@/shared/api/generated/models";

import { sumCents, toCents } from "@/shared/lib/money-cents";

/** The money columns of the driver detail, in screen order. */
export interface StatementMoney {
  earnings: number;
  otherPay: number;
  deductions: number;
  reimbursement: number;
  advance: number;
  net: number;
  paid: number;
}

/**
 * A statement's screen columns, in cents. "Earnings" is trip earnings plus
 * accessories. Reimbursement and advance are PARTS of other pay — shown beside
 * it, never added to it.
 */
export const statementMoney = (statement: SalaryPayoutStatement): StatementMoney => ({
  earnings: sumCents(statement.earnings, statement.accessories),
  otherPay: toCents(statement.other_pay),
  deductions: toCents(statement.total_deductions),
  reimbursement: toCents(statement.reimbursement),
  advance: toCents(statement.advance),
  net: toCents(statement.total_net),
  paid: toCents(statement.paid),
});

/** The totals row — the backend's own totals, with the same "Earnings" sum. */
export const payoutTotals = (report: SalaryPayoutReport): StatementMoney => ({
  earnings: sumCents(report.total_earnings, report.total_accessories),
  otherPay: toCents(report.total_other_pay),
  deductions: toCents(report.total_deductions),
  reimbursement: toCents(report.total_reimbursement),
  advance: toCents(report.total_advance),
  net: toCents(report.total_net),
  paid: toCents(report.total_paid),
});
