"use client";

import { AccountingSyncBadge, accountingSystemName } from "@/entities/accounting-sync";
import type { ArBatchStatus, ArInvoiceDetailRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import {
  DetailSideCard,
  DetailSideCardRow,
  HoverPrefetchLink,
  OutlineStatusBadge,
} from "@/shared/ui";

import { formatArMoney, formatArStatus } from "../lib/formatters";
import { AR_LOAD_INVOICE_STATUS_CONFIG } from "../model/load-invoice-status-config";
import { ArBatchStatusBadge } from "./ar-batch-status-badge";

/** Figma's rail labels run to "Invoice batch number:" — wider than the 132px default. */
const LABEL = "w-[142px] whitespace-nowrap";

const money = (value: string | null | undefined) =>
  value != null && value !== "" ? formatArMoney(value) : "—";

const dash = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "—";
};

/** `20` → "20 days"; falls back to the server's own terms sentence. */
const invoiceTerms = (days: number | null | undefined, statement: string | null | undefined) => {
  if (days != null) return `${days} ${days === 1 ? "day" : "days"}`;
  return dash(statement);
};

/**
 * "Invoices info" card in the right rail of the invoice-line page (Figma
 * 2819:47996): the invoice's own numbers and money, with the line's invoice
 * status as the card's trailing pill. An invoice that has been through the
 * accounting sync closes with a row named after the system ("QuickBooks:")
 * saying where it stands there.
 */
export function ArInvoiceInfoCard({ line }: { line: ArInvoiceDetailRead }) {
  const statusConfig = AR_LOAD_INVOICE_STATUS_CONFIG[line.load_invoice_status];
  const { invoicePageHref } = useEntityDetailUrlOpeners();
  const invoiceNumber = dash(line.invoice_number);

  return (
    <DetailSideCard
      title="Invoices info"
      action={
        <OutlineStatusBadge
          label={statusConfig?.label ?? formatArStatus(line.load_invoice_status)}
          className={statusConfig?.textClassName}
          icon={statusConfig?.icon}
        />
      }
      contentClassName="gap-2.5"
    >
      <DetailSideCardRow label="Invoice number:" labelClassName={LABEL}>
        {/* Blue in Figma — this page's subject, echoed from the header title. */}
        {invoiceNumber === "—" ? (
          <span className="block truncate font-medium">—</span>
        ) : (
          <HoverPrefetchLink
            href={invoicePageHref(line.uuid)}
            className="block truncate font-medium text-primary hover:underline"
          >
            {invoiceNumber}
          </HoverPrefetchLink>
        )}
      </DetailSideCardRow>
      <DetailSideCardRow label="Invoice batch number:" labelClassName={LABEL}>
        <span className="block truncate">{dash(line.batch_reference_number)}</span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Batch status :" labelClassName={LABEL}>
        <ArBatchStatusBadge status={line.batch_status as ArBatchStatus} />
      </DetailSideCardRow>
      <DetailSideCardRow label="Is delivered:" labelClassName={LABEL}>
        {line.is_delivered ? "Yes" : "No"}
      </DetailSideCardRow>
      <DetailSideCardRow label="Invoice amount :" labelClassName={LABEL}>
        <span className="tabular-nums">{money(line.invoice_amount)}</span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Billed total:" labelClassName={LABEL}>
        <span className="tabular-nums">{money(line.billed_total ?? line.line_amount)}</span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Amount received:" labelClassName={LABEL}>
        <span className="tabular-nums">{money(line.amount_received)}</span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Short paid:" labelClassName={LABEL}>
        <span className="tabular-nums">{money(line.short_paid)}</span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Invoice terms:" labelClassName={LABEL}>
        {invoiceTerms(line.invoice_terms_days, line.invoice_terms_statement)}
      </DetailSideCardRow>
      {line.accounting_sync ? (
        <DetailSideCardRow
          label={`${accountingSystemName(line.accounting_sync.provider_key)}:`}
          labelClassName={LABEL}
        >
          <AccountingSyncBadge sync={line.accounting_sync} variant="dot" />
        </DetailSideCardRow>
      ) : null}
    </DetailSideCard>
  );
}
