"use client";

import * as React from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { EntityLink } from "@/shared/ui";
import { NotesPanel } from "@/shared/ui/notes";
import type { TransactionRead, TransactionSourceType } from "@/shared/api/generated/models";

import { formatAmount, formatDate, formatDirection } from "../lib/formatters";

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

/** Date+time format matching other accounting detail screens (e.g. AR). */
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
};

const SOURCE_TYPE_LABELS: Record<TransactionSourceType, string> = {
  driver_payroll_line: "Driver Settlement",
  payroll_run: "Payroll Run",
  bills_batch: "Bills Batch",
  // Ledger granularity changed: a bill posts its own transaction now, one per
  // bill, instead of one per batch — `bills_batch` rows remain valid history.
  bill: "Bill",
  manual: "Manual",
  // Legacy — nothing writes these anymore, but historical rows still resolve.
  fuel_import: "Fuel Import",
  toll_import: "Toll Import",
  fuel_transaction: "Fuel Purchase",
  toll_transaction: "Toll Crossing",
  vehicle_finance_payment: "Vehicle Finance Payment",
  work_order: "Work Order",
  claim: "Claim",
  inspection: "Inspection",
  // An office employee's month marked paid (the backend files it under "Employee Pay").
  employee_pay_month: "Employee Pay",
  // Money handed to an office employee before their month is closed.
  employee_pay_advance: "Employee Advance",
  // A fixed sum an office employee owes the company, paid off a month at a time.
  employee_balance: "Employee Balance",
};

const formatSourceType = (value: TransactionSourceType): string =>
  SOURCE_TYPE_LABELS[value] ?? value;

/** A rounded card holding label→value rows (Figma 888:34813). */
function InfoCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-0.5 rounded-[12px] border border-line bg-surface-card p-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Inline `label   value` row (Figma 888:34814). */
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-[120px] shrink-0 text-label-secondary">{label}</span>
      <span className="min-w-0 flex-1 truncate font-medium text-label">{value}</span>
    </div>
  );
}

/** Stacked `label / value` field for the wide bottom cards (Figma 888:34835). */
function InfoField({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <InfoCard className={className}>
      <span className="text-sm text-label-secondary">{label}</span>
      <span className="text-sm font-medium text-label">{value}</span>
    </InfoCard>
  );
}

export interface TransactionDetailViewProps {
  data: TransactionRead;
  /** Close the modal (wired to both the header "Close" and the footer "Cancel"). */
  onClose: () => void;
  /** Injected `FilesSection` for this transaction (FSD: feature→feature ban). */
  filesSlot?: React.ReactNode;
}

/**
 * Read-only transaction detail rendered as modal content (Figma 888:34805):
 * a header (reference + Close), a grid of info cards, then a two-column
 * Note / Files area and a Cancel footer. Notes reuse the shared `NotesPanel`;
 * Files come in as an injected `FilesSection` slot.
 */
export function TransactionDetailView({ data, onClose, filesSlot }: TransactionDetailViewProps) {
  // Only payroll runs have a dedicated page today; other sources stay text.
  // App-relative: `EntityLink` scopes it to the organization and selection.
  const sourceHref =
    data.source_type === "payroll_run" && data.source_uuid
      ? `/accounting/accounts-payable/runs/${data.source_uuid}`
      : null;

  return (
    <div className="flex max-h-[calc(100vh-4rem)] w-full flex-col">
      {/* Header */}
      <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4">
        <p className="truncate text-xl font-medium leading-8 text-label">
          {dash(data.reference_number)}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 cursor-pointer text-base font-medium text-destructive transition-colors hover:text-destructive/80"
        >
          Close
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {/* Info cards */}
        <div className="flex flex-col gap-2 border-b border-line p-4">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <InfoCard>
              <InfoRow label="Transaction date:" value={formatDate(data.transaction_date)} />
              <InfoRow label="Direction:" value={formatDirection(data.direction)} />
            </InfoCard>
            <InfoCard>
              <InfoRow label="Amount" value={formatAmount(data.amount)} />
              <InfoRow label="Category" value={dash(data.category_name)} />
            </InfoCard>
            <InfoCard>
              <InfoRow label="Source type" value={formatSourceType(data.source_type)} />
              {sourceHref && data.source_reference ? (
                <div className="flex items-center gap-3 text-sm">
                  <span className="w-[120px] shrink-0 text-label-secondary">Source reference:</span>
                  <EntityLink href={sourceHref}>{data.source_reference}</EntityLink>
                </div>
              ) : (
                <InfoRow label="Source reference:" value={dash(data.source_reference)} />
              )}
            </InfoCard>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-[277px_1fr]">
            <InfoField label="Created at:" value={formatDateTime(data.created_at)} />
            <InfoField label="Description:" value={dash(data.description)} />
          </div>
        </div>

        {/* Note | Files — fixed column height (Figma 888:34842, 466px); the child
            selectors stretch NotesPanel / FilesSection (neither takes a className)
            so both panels fill the column instead of sitting at their min-height. */}
        <div className="flex flex-col md:h-[466px] md:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-2 border-b border-line p-4">
            <p className="text-xl font-medium leading-8 text-label">Note</p>
            <div className="flex min-h-[280px] flex-1 flex-col md:min-h-0 [&>div]:min-h-0 [&>div]:flex-1">
              <NotesPanel ownerUuid={data.uuid} ownerType="transactions" />
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2 border-b border-line p-4 md:border-l">
            <p className="text-xl font-medium leading-8 text-label">Files</p>
            <div className="flex min-h-[280px] flex-1 flex-col md:min-h-0 [&>div]:flex [&>div]:min-h-0 [&>div]:flex-1 [&>div]:flex-col">
              {filesSlot}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex shrink-0 items-center justify-end p-4">
        <Button
          variant="outline"
          onClick={onClose}
          className="w-[100px] rounded-[12px] shadow-none"
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

export default React.memo(TransactionDetailView);
