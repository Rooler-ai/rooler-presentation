import {
  formatCommissionPercent,
  isManualBasis,
  payTypeHasCommission,
  payTypeHasSalary,
} from "@/entities/employee";
import { CommissionRateType } from "@/shared/api/generated/models";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";

import { commissionUnitLabel } from "./commission-items";

type PayTermsSource = Pick<
  EmployeePayLine,
  | "pay_type"
  | "commission_basis"
  | "commission_rate_type"
  | "commission_percent"
  | "commission_unit_amount"
>;

/**
 * What the person is paid by, in a few words — the pill beside the name on a
 * statement's page, where a driver's statement says "Percent: 34%":
 * "Salary", "Commission 2%", "Salary + 2%", "Salary + $50.00 per trip". A
 * commission typed each month has no rate to show.
 */
export const payTermsLabel = (line: PayTermsSource): string => {
  const salary = payTypeHasSalary(line.pay_type);
  if (!payTypeHasCommission(line.pay_type)) return "Salary";

  const rate = isManualBasis(line.commission_basis)
    ? null
    : line.commission_rate_type === CommissionRateType.per_unit
      ? `${formatMoney(line.commission_unit_amount)} per ${commissionUnitLabel(line.commission_basis, null) ?? "item"}`
      : formatCommissionPercent(line.commission_percent);

  if (salary) return rate ? `Salary + ${rate}` : "Salary + commission";
  return rate ? `Commission ${rate}` : "Commission";
};
