import type {
  AccountingSyncSummary,
  CompanySummary,
  PayrollRunListItem,
  PayrollRunRead,
  PayrollRunStatus,
} from "@/shared/api/generated/models";

/** Flat row shape consumed by the payroll-runs DataGridTable. */
export interface PayrollRunRow {
  id: string;
  uuid: string;
  /** The company the run pays — the Company column under several companies. */
  company: CompanySummary;
  settlement_number: string | null;
  status: PayrollRunStatus;
  /** When the run was marked paid — its pay day (BAC-547 Part 6); null until then. */
  paid_at: string | null;
  period_start: string;
  period_end: string;
  driver_line_count: number;
  total_gross: string;
  /** Σ linehaul driver pay across the run's settlements. */
  total_pay: string | null;
  /** Σ the drivers' cut of accessorials across the run. */
  total_accessories: string | null;
  total_deductions: string;
  total_net: string;
  notes: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
  /** How many of the run's settlements are in the accounting system (a run is never synced itself). */
  accounting_sync_summary: AccountingSyncSummary | null;
}

export const mapPayrollRunToRow = (run: PayrollRunListItem): PayrollRunRow => ({
  id: run.uuid,
  uuid: run.uuid,
  company: run.company,
  settlement_number: run.settlement_number ?? null,
  status: run.status,
  paid_at: run.paid_at ?? null,
  period_start: run.period_start,
  period_end: run.period_end,
  driver_line_count: run.driver_line_count ?? 0,
  total_gross: run.total_gross,
  total_pay: run.total_pay ?? null,
  total_accessories: run.total_accessories ?? null,
  total_deductions: run.total_deductions,
  total_net: run.total_net,
  notes: run.notes ?? null,
  created_by_name: run.created_by?.full_name ?? null,
  created_at: run.created_at,
  updated_at: run.updated_at,
  accounting_sync_summary: run.accounting_sync_summary ?? null,
});

/** Reduce a full `PayrollRunRead` to the list-item shape so cached list pages
 * can be patched in place after a mutation. */
export const payrollRunReadToListItem = (read: PayrollRunRead): PayrollRunListItem => ({
  uuid: read.uuid,
  company: read.company,
  settlement_number: read.settlement_number,
  period_start: read.period_start,
  period_end: read.period_end,
  total_gross: read.total_gross,
  total_deductions: read.total_deductions,
  total_net: read.total_net,
  status: read.status,
  paid_at: read.paid_at,
  notes: read.notes,
  created_by: read.created_by,
  created_at: read.created_at,
  updated_at: read.updated_at,
});
