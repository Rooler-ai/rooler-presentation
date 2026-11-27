import type {
  AccountingSyncState,
  BillStatus,
  // orval renamed `BillSummary` → namespaced name after the WO refactor added a
  // second bill-summary schema (collision disambiguation).
  AppAccountingBillsResponsesBillsBillSummary as BillSummary,
} from "@/shared/api/generated/models";

/** Documented bill classifications (the API accepts any string; these are the suggested set). */
export const BILL_TYPE_OPTIONS = [
  { value: "vendor_invoice", label: "Vendor invoice" },
  { value: "owner_statement", label: "Owner statement" },
  { value: "credit_memo", label: "Credit memo" },
] as const;

export interface BillRow {
  id: string;
  uuid: string;
  referenceNumber: string | null;
  billType: string | null;
  status: BillStatus;
  billDate: string;
  periodStart: string | null;
  periodEnd: string | null;
  totalGross: string;
  totalDeductions: string;
  totalNet: string;
  /** Who the bill is payable to — a batch spans several vendors, so this is
   * how a bill is told apart from its siblings in the same batch. */
  vendorName: string | null;
  vendorType: string | null;
  /** The company the bill belongs to — whose books an accounting sync writes it to. */
  companyUuid: string | null;
  /** Where the bill stands in the accounting system; `null` = never synced. */
  accountingSync: AccountingSyncState | null;
}

export function mapBillToRow(bill: BillSummary): BillRow {
  return {
    id: bill.uuid,
    uuid: bill.uuid,
    referenceNumber: bill.reference_number ?? null,
    billType: bill.bill_type ?? null,
    status: bill.status,
    billDate: bill.bill_date,
    periodStart: bill.period_start ?? null,
    periodEnd: bill.period_end ?? null,
    totalGross: bill.total_gross,
    totalDeductions: bill.total_deductions,
    totalNet: bill.total_net,
    vendorName: bill.vendor?.name ?? null,
    vendorType: bill.vendor?.vendor_type ?? null,
    companyUuid: bill.company?.uuid ?? null,
    accountingSync: bill.accounting_sync ?? null,
  };
}
