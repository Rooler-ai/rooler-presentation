import { format, max as latest, startOfMonth, subMonths } from "date-fns";

import { SALARY_REPORT_MAX_MONTHS } from "./month";

/**
 * The months a person's figures open on from the payout grid: the months the
 * grid's dates run through, as `YYYY-MM`. The detail takes twelve months at
 * most (as the salary report), so a longer range keeps its last twelve.
 */
export const payoutDetailMonths = (range: {
  start: Date;
  end: Date;
}): { start_month: string; end_month: string } => {
  const end = startOfMonth(range.end);
  const earliest = subMonths(end, SALARY_REPORT_MAX_MONTHS - 1);
  const start = latest([startOfMonth(range.start), earliest]);
  return { start_month: format(start, "yyyy-MM"), end_month: format(end, "yyyy-MM") };
};
