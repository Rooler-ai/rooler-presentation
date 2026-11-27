import type {
  AccountingSyncState,
  DriverPayrollLineDetail,
  DriverPayrollLineStatus,
  PayrollRunStatus,
} from "@/shared/api/generated/models";

/** Flat row for the settlements table inside a run. */
export interface DriverPayrollLineRow {
  id: string;
  uuid: string;
  /** The company the settlement belongs to — whose books an accounting sync writes it to. */
  company_uuid: string | null;
  /** Where the settlement stands in the accounting system; `null` = never synced. */
  accounting_sync: AccountingSyncState | null;
  statement_number: string | null;
  /** Parent run uuid — for linking through to the settlement detail route. */
  run_uuid: string;
  /** The parent run's own number (`PR-…`) and status. */
  run_number: string | null;
  run_status: PayrollRunStatus | null;
  driver_uuid: string;
  driver_name: string;
  status: DriverPayrollLineStatus;
  /** Contract terms frozen on the settlement when it was generated. */
  contract_type: string | null;
  rate_type: string | null;
  rate_value: string | null;
  /** Split per-mile rates, e.g. `{"loaded": 0.88, "deadhead": 0.6}` (cpm only). */
  cpm_rates: Record<string, unknown> | null;
  total_trips: number;
  total_miles: string;
  /** Σ gross_rate — what the loads bill. Company revenue, not the driver's pay. */
  load_pay: string | null;
  /** Σ driver_pay — the driver's linehaul earnings from the trips. */
  total_trip_gross: string | null;
  /** The driver's cut of accessorials (not what they were worth). */
  accessories: string | null;
  /** Bonus, reimbursement and manual pay lines. */
  other_pays: string | null;
  total_gross: string;
  total_deductions: string;
  total_net: string;
  /** Frozen: edits beneath it are refused. Not the same fact as `status === settled`. */
  is_locked: boolean;
  settled_at: string | null;
  created_at: string;
  updated_at: string;
}

export const mapDriverPayrollLineToRow = (line: DriverPayrollLineDetail): DriverPayrollLineRow => ({
  id: line.uuid,
  uuid: line.uuid,
  company_uuid: line.company?.uuid ?? null,
  accounting_sync: line.accounting_sync ?? null,
  statement_number: line.statement_number ?? null,
  run_uuid: line.payroll_run.uuid,
  run_number: line.payroll_run.settlement_number ?? null,
  run_status: line.payroll_run.status ?? null,
  driver_uuid: line.driver.uuid,
  driver_name: line.driver.full_name,
  status: line.status,
  contract_type: line.contract.contract_type ?? null,
  rate_type: line.contract.rate_type ?? null,
  rate_value: line.contract.rate_value ?? null,
  cpm_rates: line.contract.cpm_rates ?? null,
  total_trips: line.total_trips,
  total_miles: line.total_miles,
  load_pay: line.load_pay ?? null,
  total_trip_gross: line.total_trip_gross ?? null,
  accessories: line.accessories ?? null,
  other_pays: line.other_pays ?? null,
  total_gross: line.total_gross,
  total_deductions: line.total_deductions,
  total_net: line.total_net,
  is_locked: line.is_locked === true,
  settled_at: line.settled_at ?? null,
  created_at: line.created_at,
  updated_at: line.updated_at,
});
