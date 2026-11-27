import type {
  AccountingSyncSummary,
  BillsBatchRead,
  BillsBatchStatus,
  BillsBatchSummary,
  CompanySummary,
} from "@/shared/api/generated/models";

export interface BillsBatchRow {
  id: string;
  uuid: string;
  /** The company the batch pays out of — the Company column under several companies. */
  company: CompanySummary;
  referenceNumber: string | null;
  status: BillsBatchStatus;
  billDate: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  billsCount: number;
  totalGross: string;
  totalDeductions: string;
  totalDue: string;
  createdAt: string;
  updatedAt: string;
  /** How many of the batch's bills are in the accounting system (a batch is never synced itself). */
  accountingSyncSummary: AccountingSyncSummary | null;
}

export function mapBillsBatchToRow(batch: BillsBatchSummary): BillsBatchRow {
  return {
    id: batch.uuid,
    uuid: batch.uuid,
    company: batch.company,
    referenceNumber: batch.reference_number ?? null,
    status: batch.status,
    billDate: batch.bill_date ?? null,
    periodStart: batch.period_start ?? null,
    periodEnd: batch.period_end ?? null,
    billsCount: batch.bills_count,
    totalGross: batch.total_gross,
    totalDeductions: batch.total_deductions,
    totalDue: batch.total_due,
    createdAt: batch.created_at,
    updatedAt: batch.updated_at,
    accountingSyncSummary: batch.accounting_sync_summary ?? null,
  };
}

/** Project a full read back to a summary (for optimistic list-cache patches). */
export function billsBatchReadToSummary(read: BillsBatchRead): BillsBatchSummary {
  return {
    uuid: read.uuid,
    company: read.company,
    reference_number: read.reference_number,
    status: read.status,
    bill_date: read.bill_date,
    period_start: read.period_start,
    period_end: read.period_end,
    bills_count: read.bills_count,
    total_gross: read.total_gross,
    total_deductions: read.total_deductions,
    total_due: read.total_due,
    created_at: read.created_at,
    updated_at: read.updated_at,
  };
}
