import {
  formatCommissionPercent,
  formatUnitCount,
  isManualBasis,
  payTypeHasCommission,
  payTypeHasSalary,
} from "@/entities/employee";
import { CommissionRateType } from "@/shared/api/generated/models";
import type { EmployeePayLine, PayExtra } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";

/**
 * One row of a statement's Pay table: the fixed figures the pay type has —
 * salary, commission — then the extra pay lines (a bonus, a reimbursement),
 * each added, edited and removed on its own as on a driver's Pay tab.
 */
export interface PayRow {
  key: string;
  kind: "salary" | "commission" | "extra" | "bonus";
  type: string;
  /** How the figure was reached, or what the pay line is for; `null` = nothing to say. */
  description: string | null;
  /** What was counted ("3 trips"), shown after the description as a link to the Trips tab. */
  counted: string | null;
  /** The commission was typed by hand: it no longer follows what is counted. */
  typed: boolean;
  amount: string;
  /** The extra pay line behind the row — it can be edited and removed. */
  pay: PayExtra | null;
}

type PayRowSource = Pick<
  EmployeePayLine,
  | "pay_type"
  | "salary_amount"
  | "prorated"
  | "days_covered"
  | "days_in_month"
  | "commission_basis"
  | "commission_rate_type"
  | "commission_percent"
  | "commission_unit_amount"
  | "base_amount"
  | "gross_amount"
  | "units_count"
  | "commission_amount"
  | "commission_overridden"
  | "bonus"
  | "pays"
>;

/**
 * The rows of the Pay table, in the order they add up to the gross.
 * `unitLabel` is the basis' unit in words ("load", "hired driver") — it comes
 * with the counted items, so until they load the count reads "N items".
 *
 * The line's `bonus` is the sum of its pay lines (BAC-547 Part 7). A bonus
 * with no pay line behind it — a line read before the backend split it into
 * lines — still shows, as one row that cannot be edited.
 */
export const payRowsOf = (line: PayRowSource, unitLabel?: string | null): PayRow[] => {
  const rows: PayRow[] = [];

  if (payTypeHasSalary(line.pay_type)) {
    const prorated = line.prorated && line.days_covered != null && line.days_in_month != null;
    rows.push({
      key: "salary",
      kind: "salary",
      type: "Salary",
      description: prorated
        ? `Prorated: the contract covers ${line.days_covered} of ${line.days_in_month} days`
        : null,
      counted: null,
      typed: false,
      amount: line.salary_amount,
      pay: null,
    });
  }

  if (payTypeHasCommission(line.pay_type)) {
    // A manual commission counts nothing: there is no calculated figure behind it.
    const manual = isManualBasis(line.commission_basis);
    const perUnit = line.commission_rate_type === CommissionRateType.per_unit;
    rows.push({
      key: "commission",
      kind: "commission",
      type: "Commission",
      description: manual
        ? "Typed each month: this contract counts nothing"
        : perUnit
          ? `${formatMoney(line.commission_unit_amount)} ×`
          : `${formatCommissionPercent(line.commission_percent)} of ${formatMoney(line.base_amount ?? line.gross_amount)} ·`,
      counted: manual ? null : formatUnitCount(line.units_count ?? 0, unitLabel),
      typed: !manual && line.commission_overridden,
      amount: line.commission_amount,
      pay: null,
    });
  }

  const pays = line.pays ?? [];
  for (const pay of pays) {
    rows.push({
      key: `pay-${pay.uuid}`,
      kind: "extra",
      type: "Extra pay",
      description: pay.description,
      counted: null,
      typed: false,
      amount: pay.amount,
      pay,
    });
  }

  if (pays.length === 0 && Number(line.bonus) !== 0) {
    rows.push({
      key: "bonus",
      kind: "bonus",
      type: "Bonus",
      description: null,
      counted: null,
      typed: false,
      amount: line.bonus,
      pay: null,
    });
  }

  return rows;
};
