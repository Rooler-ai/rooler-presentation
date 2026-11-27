import { CheckCircle, CircleAlert, CirclePlus, Clock, FileQuestion, SearchX } from "lucide-react";

import type {
  ArReconciliationMatchStatusEnum,
  ArReconciliationStatusEnum,
  ArRemittanceRowKindEnum,
} from "@/shared/api/generated/models";

import type { ArLoadInvoiceStatusConfig } from "./load-invoice-status-config";

/**
 * Reconciliation run status pill config, in the `OutlineStatusBadge` shape — the AR
 * colour language: orange = still being worked, green = applied.
 */
export const AR_RECONCILIATION_STATUS_CONFIG: Record<
  ArReconciliationStatusEnum,
  ArLoadInvoiceStatusConfig
> = {
  draft: { label: "Draft", textClassName: "text-accent-orange", icon: Clock },
  posted: { label: "Posted", textClassName: "text-accent-green", icon: CheckCircle },
};

/**
 * Where one invoice of a run landed against the payer's report. Green = credited in full,
 * orange = off either way (short or over — the invoice-status pill colours both orange;
 * the icon tells them apart), red = the report never mentions it.
 *
 * `unmatched_in_file` is left over from the model where a report row was a line; it no
 * longer appears on lines — unmatched report rows are the report tab's empty `applied_to`.
 */
export const AR_RECONCILIATION_MATCH_STATUS_CONFIG: Record<
  ArReconciliationMatchStatusEnum,
  ArLoadInvoiceStatusConfig
> = {
  matched: { label: "Matched", textClassName: "text-accent-green", icon: CheckCircle },
  short_paid: { label: "Short paid", textClassName: "text-accent-orange", icon: CircleAlert },
  over_paid: { label: "Over paid", textClassName: "text-accent-orange", icon: CirclePlus },
  missing_from_file: {
    label: "Not in report",
    textClassName: "text-destructive",
    icon: SearchX,
  },
  unmatched_in_file: {
    label: "Unmatched",
    textClassName: "text-label-tertiary",
    icon: FileQuestion,
  },
};

/**
 * A payment line of the report that matched none of the run's invoices ("payment only") —
 * the mirror of `missing_from_file`, from the report's side.
 */
export const AR_RECONCILIATION_NOT_IN_RUN_STATUS: ArLoadInvoiceStatusConfig = {
  label: "Not in run",
  textClassName: "text-accent-orange",
  icon: FileQuestion,
};

/** What a line of the payer's report is: money for an invoice, the payer's own fee, or neither. */
export const AR_REMITTANCE_ROW_KIND_LABEL: Record<ArRemittanceRowKindEnum, string> = {
  payment: "Payment",
  fee: "Fee",
  adjustment: "Adjustment",
};
