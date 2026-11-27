import type { CompanySummary, EmployeeRecurringChargeRead } from "@/shared/api/generated/models";

import { toChargeMonth } from "../lib/month";

/** Flat row for the employee recurring-charges table. */
export interface EmployeeRecurringChargeRow {
  id: string;
  uuid: string;
  /** The company the charge belongs to — the Company column under several companies. */
  company: CompanySummary;
  /** Null when the backend sends no person (a removed member). */
  employee_uuid: string | null;
  employeeName: string;
  description: string;
  amount: string;
  /** `YYYY-MM` — the first month the charge is put on a statement. */
  start_month: string;
  /** `YYYY-MM`, the last month it is charged; null = no end. */
  end_month: string | null;
  /** `false` = paused: it is kept, but skipped on the next statements. */
  is_active: boolean;
  notes: string | null;
}

export const mapEmployeeRecurringChargeToRow = (
  charge: EmployeeRecurringChargeRead,
): EmployeeRecurringChargeRow => ({
  id: charge.uuid,
  uuid: charge.uuid,
  company: charge.company,
  employee_uuid: charge.employee?.uuid ?? null,
  employeeName: charge.employee?.full_name?.trim() || "—",
  description: charge.description,
  amount: charge.amount,
  start_month: toChargeMonth(charge.start_month),
  end_month: charge.end_month ? toChargeMonth(charge.end_month) : null,
  is_active: charge.is_active,
  notes: charge.notes?.trim() || null,
});
