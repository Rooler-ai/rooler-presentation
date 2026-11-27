"use client";

import { useCallback, useMemo, useState } from "react";

import {
  AccountingSyncButton,
  AccountingSyncDialog,
  AccountingSyncFailureNotice,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import type { ArInvoiceDetailRead } from "@/shared/api/generated/models";
import { useBreadcrumbLabel, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DispatcherPageLink,
  EntityLink,
  InfoGridCard,
  NotesActivityTabs,
  OutlineStatusBadge,
  PdfViewerSheet,
  type InfoGridItem,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconArrowNarrowLeft, IconBank, IconClipboard, IconShare06 } from "@/shared/ui/icons";

import { getArLoadInvoicePdf } from "../api/load-invoice-pdf";
import { useArInvoiceAccountingSync } from "../hooks/use-ar-accounting-sync";
import { useArInvoiceLineDetailQuery } from "../hooks/use-ar-invoice-line-detail-query";
import { formatArMoney, formatArRate, formatArStatus } from "../lib/formatters";
import { AR_LOAD_STATUS_CONFIG } from "../model/load-status-config";
import { ArInvoiceLineFeesSection } from "./ar-invoice-line-fees-section";
import { ArInvoiceLinePaymentsSection } from "./ar-invoice-line-payments-section";
import { ArInvoiceInfoCard } from "./ar-invoice-info-card";
import { ArInvoiceLineSection } from "./ar-invoice-line-section";
import { ArInvoiceLineWaypointsSection } from "./ar-invoice-line-waypoints-section";

const money = (value: string | null | undefined) =>
  value != null && value !== "" ? formatArMoney(value) : null;

const text = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

export type ArInvoiceLineDetailPageProps = {
  /**
   * The line itself. The URL is still batch-scoped, so the route resolves this
   * from `GET /loads/{uuid}/ar` — `features/accounting/ar` may not reach into
   * `features/loads` for it.
   */
  invoiceUuid: string | null;
  batchUuid: string;
  loadUuid: string;
  /** Back navigation — the batch the line was opened from (`?from=` when set). */
  onBack: () => void;
};

/**
 * Invoice-line detail page (Figma 2812:46802) — the full page that replaced the
 * `?ar_batch_load=` drawer. 54px header (back arrow, invoice number, View in
 * PDF), then the detail-page frame the claim and candidate pages share: a body
 * column of white bands (Current assignments + Factoring, Waypoints, Payments,
 * Fees) beside a persistent right rail (Invoices info, Activity | Notes).
 *
 * The invoice's place in the company's accounting system (QuickBooks) is a row
 * of the Invoices info card, each payment's a column of the Payments table; the
 * Sync button for the invoice sits in the header, a payment's in its row.
 */
export function ArInvoiceLineDetailPage({
  invoiceUuid,
  batchUuid,
  loadUuid,
  onBack,
}: ArInvoiceLineDetailPageProps) {
  const { data: line, isLoading, isError } = useArInvoiceLineDetailQuery(invoiceUuid);

  useBreadcrumbLabel(loadUuid, text(line?.invoice_number) ?? (line ? "Invoice" : undefined));
  useBreadcrumbLabel(batchUuid, text(line?.batch_reference_number) ?? undefined);

  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary">
        <Skeleton className="h-[54px] w-full" />
        <div className="flex min-h-0 flex-1 gap-1">
          <Skeleton className="h-full flex-1" />
          <Skeleton className="h-full w-[401px]" />
        </div>
      </div>
    );
  }

  if (isError || !line) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This invoice line could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <IconArrowNarrowLeft className="mr-2 size-4" aria-hidden="true" /> Back
        </Button>
      </div>
    );
  }

  return (
    <ArInvoiceLineDetailBody
      line={line}
      batchUuid={batchUuid}
      loadUuid={loadUuid}
      onBack={onBack}
    />
  );
}

function ArInvoiceLineDetailBody({
  line,
  batchUuid,
  loadUuid,
  onBack,
}: {
  line: ArInvoiceDetailRead;
  batchUuid: string;
  loadUuid: string;
  onBack: () => void;
}) {
  const { loadPageHref } = useEntityDetailUrlOpeners();
  const [isPdfOpen, setIsPdfOpen] = useState(false);
  // Syncing is a line-level write on the batch, like a fee or a payment.
  const canUpdate = useCan(PERMISSIONS.AR_BATCH_UPDATE);
  const title = text(line.invoice_number) ?? text(line.load.internal_id) ?? "Invoice";
  const accountingSync = useArInvoiceAccountingSync({
    invoiceUuid: line.uuid,
    loadUuid,
    companyUuid: line.company?.uuid ?? null,
    sync: line.accounting_sync,
    label: title,
  });
  // The Sync button opens the dialog: the platform is picked there, and the
  // sync then runs as a background task (the card in the bottom corner).
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);

  // Keyed on the load uuid so the viewer's fetch effect doesn't re-run on every
  // render of this page — an unstable fetcher re-renders the PDF endlessly.
  const fetchInvoicePdf = useCallback(() => getArLoadInvoicePdf(loadUuid), [loadUuid]);

  const assignmentItems = useMemo((): InfoGridItem[] => {
    const loadNumber = text(line.load.load_number);
    const drivers = (line.drivers ?? [])
      .map((driver) => driver.name?.trim())
      .filter(Boolean)
      .join(", ");
    const loadStatus = line.load_status;
    const statusConfig = loadStatus ? AR_LOAD_STATUS_CONFIG[loadStatus] : undefined;

    return [
      {
        label: "Load number",
        value: loadNumber ? (
          <EntityLink href={loadPageHref(line.load.uuid)}>{loadNumber}</EntityLink>
        ) : null,
      },
      { label: "Internal ID", value: text(line.load.internal_id) },
      {
        label: "Load status",
        value: loadStatus ? (
          <OutlineStatusBadge
            label={statusConfig?.label ?? formatArStatus(loadStatus)}
            className={statusConfig?.textClassName}
            showCheck={statusConfig?.showCheck}
          />
        ) : null,
      },
      { label: "Driver", value: drivers || null },
      {
        label: "Dispatcher",
        value: line.dispatcher?.user?.full_name?.trim() ? (
          <DispatcherPageLink
            dispatcherUuid={line.dispatcher.uuid}
            name={line.dispatcher.user?.full_name}
          />
        ) : (
          text(null)
        ),
      },
      {
        label: "Broker terms",
        value:
          line.broker_terms_days != null
            ? `${line.broker_terms_days} ${line.broker_terms_days === 1 ? "day" : "days"}`
            : null,
      },
      { label: "Broker", value: text(line.load_broker?.name), span: "full" },
    ];
  }, [line, loadPageHref]);

  const factoringItems = useMemo((): InfoGridItem[] => {
    const rate = (value: string | null | undefined) => {
      const formatted = formatArRate(value);
      return formatted === "—" ? null : formatted;
    };

    return [
      { label: "Company", value: text(line.factoring?.name) },
      // The rate frozen onto this line when the load was attached — a fraction
      // (0.0250). `factoring.fee_pct` is the factor's *current* percentage and
      // drifts from it once the fee is edited.
      { label: "Fee rate", value: rate(line.factoring_fee_rate) },
      { label: "Advance rate", value: rate(line.advance_rate) },
      { label: "Advance amount", value: money(line.advance_amount) },
      { label: "Reserve amount", value: money(line.reserve_amount) },
      {
        label: "Recourse",
        value: line.is_recourse == null ? null : line.is_recourse ? "Yes" : "No",
      },
    ];
  }, [line]);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      {/* Header (Figma 2812:47272) */}
      <header className="flex h-[54px] shrink-0 items-center justify-between gap-4 bg-surface px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to batch loads"
            className="flex shrink-0 items-center text-label transition-opacity hover:opacity-70"
          >
            <IconArrowNarrowLeft className="size-6" aria-hidden="true" />
          </button>
          <h1 className="truncate text-xl/8 font-medium text-label">{title}</h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {canUpdate && accountingSync.offered ? (
            <AccountingSyncButton onSync={() => setSyncRequest(accountingSync.dialogRequest())} />
          ) : null}
          <Button
            variant="outline"
            className="h-9 gap-1.5 rounded-[10px] px-3"
            onClick={() => setIsPdfOpen(true)}
          >
            <IconShare06 className="size-4" aria-hidden="true" />
            View in PDF
          </Button>
        </div>
      </header>

      {/* Why the last sync to the accounting system failed — only then. */}
      <AccountingSyncFailureNotice
        sync={line.accounting_sync}
        className="mt-1 shrink-0 bg-surface px-4 py-2"
      />

      {/* Body and rail scroll on their own, the way the candidate and driver
          detail pages do — reading the Fees table must not push the Invoices
          info card out of view. Each column's LAST band takes the slack
          (`flex-1`) so both white surfaces end on the same baseline. */}
      <div className="flex min-h-0 flex-1 gap-1 pt-1">
        <div className="min-w-0 flex-1 overflow-y-auto">
          <div className="flex min-h-full flex-col gap-1">
            <div className="flex items-stretch gap-1">
              <InfoGridCard
                icon={IconClipboard}
                title="Current assignments"
                items={assignmentItems}
                className="min-w-0 flex-1"
              />
              <InfoGridCard
                icon={IconBank}
                title="Factoring"
                items={factoringItems}
                className="min-w-0 flex-1"
              />
            </div>

            <ArInvoiceLineSection>
              <ArInvoiceLineWaypointsSection
                loadUuid={loadUuid}
                firstWaypoint={line.first_waypoint}
                lastWaypoint={line.last_waypoint}
              />
            </ArInvoiceLineSection>

            <ArInvoiceLineSection>
              <ArInvoiceLinePaymentsSection
                loadUuid={loadUuid}
                invoiceUuid={line.uuid}
                batchUuid={batchUuid}
                billedTotal={line.billed_total}
                invoiceAmount={line.invoice_amount}
                amountReceived={line.amount_received}
                lineAmount={line.line_amount}
                companyUuid={line.company?.uuid ?? null}
                accountingSync={accountingSync}
              />
            </ArInvoiceLineSection>

            <ArInvoiceLineSection className="flex-1">
              <ArInvoiceLineFeesSection
                loadUuid={loadUuid}
                invoiceUuid={line.uuid}
                batchUuid={batchUuid}
              />
            </ArInvoiceLineSection>
          </div>
        </div>

        <aside className="hidden w-[401px] shrink-0 overflow-y-auto lg:block">
          <div className="flex min-h-full flex-col gap-1">
            <ArInvoiceInfoCard line={line} />
            <section className="flex flex-1 flex-col bg-surface px-4 pb-4 pt-3">
              {/* Figma's rail carries Activity | Notes only — the load's files
                  live on the load page, not on one of its invoice lines. */}
              <NotesActivityTabs ownerUuid={loadUuid} ownerType="loads" />
            </section>
          </div>
        </aside>
      </div>

      <PdfViewerSheet
        open={isPdfOpen}
        onOpenChange={setIsPdfOpen}
        title={`Invoice ${title}`.trim()}
        description={
          text(line.load.load_number)
            ? `Load ${line.load.load_number}`
            : "Rendered from the load's current charges."
        }
        downloadFileName={`invoice-${text(line.invoice_number) ?? text(line.load.load_number) ?? loadUuid}`}
        fetchPdf={fetchInvoicePdf}
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </div>
  );
}
