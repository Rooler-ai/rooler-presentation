"use client";

import { useCallback, useState } from "react";

import {
  AccountingSyncBadge,
  AccountingSyncButton,
  AccountingSyncDialog,
  AccountingSyncFailureNotice,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { PdfViewerSheet } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DetailPageHeader } from "@/shared/ui/detail-page-header";
import { IconArrowNarrowLeft, IconShare06 } from "@/shared/ui/icons";

import { getArLoadInvoicePdf } from "../api/load-invoice-pdf";
import { useArInvoiceAccountingSync } from "../hooks/use-ar-accounting-sync";
import { useArInvoiceLineDetailQuery } from "../hooks/use-ar-invoice-line-detail-query";
import { ArLoadInvoiceEditProvider } from "../lib/ar-load-invoice-edit-context";
import { ArLoadInvoiceEditAction } from "./ar-load-invoice-edit-action";
import { ArLoadInvoiceTab } from "./ar-load-invoice-tab";

export type ArInvoiceDetailPageProps = {
  /** The invoice's own uuid (`ArInvoiceRead.uuid`, a load's `invoice_uuid`). */
  invoiceUuid: string;
  onBack: () => void;
};

/**
 * The invoice's own detail page, reached from every invoice-number link. The
 * body is the load page's Invoice tab — same cards and fields, same Edit
 * invoice in the header — in its `panel` card style, with "View in PDF" where
 * the load page offers "Regenerate invoice". Resolved from the invoice instead
 * of the load.
 *
 * It is also where the invoice goes to the company's accounting system
 * (QuickBooks): a pill beside the title says where it stands there, the Sync
 * button sits in the header's actions, and each payment has its own in the
 * Payments table.
 */
export function ArInvoiceDetailPage({ invoiceUuid, onBack }: ArInvoiceDetailPageProps) {
  const { data: invoice, isLoading, isError } = useArInvoiceLineDetailQuery(invoiceUuid);
  const title = invoice?.invoice_number?.trim() || "Invoice";
  const loadUuid = invoice?.load.uuid ?? null;
  const [isPdfOpen, setIsPdfOpen] = useState(false);

  // Stable per load, so the viewer's fetch effect doesn't re-run on every render.
  const fetchInvoicePdf = useCallback(() => getArLoadInvoicePdf(loadUuid ?? ""), [loadUuid]);
  // Syncing is a line-level write on the batch, like a fee or a payment.
  const canUpdate = useCan(PERMISSIONS.AR_BATCH_UPDATE);
  const accountingSync = useArInvoiceAccountingSync({
    invoiceUuid,
    loadUuid: loadUuid ?? "",
    // `undefined` until the invoice has loaded — nothing is offered before that.
    companyUuid: invoice ? (invoice.company?.uuid ?? null) : undefined,
    sync: invoice?.accounting_sync,
    label: title,
  });
  // The Sync button opens the dialog: the platform is picked there, and the
  // sync then runs as a background task (the card in the bottom corner).
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);

  useBreadcrumbLabel(invoiceUuid, invoice ? title : undefined);

  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary">
        <Skeleton className="h-[54px] w-full" />
        <div className="flex items-stretch gap-1">
          <Skeleton className="h-[220px] flex-[2]" />
          <Skeleton className="h-[220px] flex-1" />
        </div>
        <Skeleton className="h-[160px] w-full" />
      </div>
    );
  }

  if (isError || !invoice || !loadUuid) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This invoice could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <IconArrowNarrowLeft className="mr-2 size-4" aria-hidden="true" /> Back
        </Button>
      </div>
    );
  }

  const batchUuid = invoice.batch?.uuid ?? null;

  return (
    /* Edit / Cancel / Save sit in the header while the fields they drive are in
       the tab body — the provider spans both, exactly as on the load page. */
    <ArLoadInvoiceEditProvider loadUuid={loadUuid} invoiceUuid={invoiceUuid} batchUuid={batchUuid}>
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary">
        <DetailPageHeader
          title={title}
          onBack={onBack}
          statusSlot={
            invoice.accounting_sync ? <AccountingSyncBadge sync={invoice.accounting_sync} /> : null
          }
        >
          {canUpdate && accountingSync.offered ? (
            <AccountingSyncButton onSync={() => setSyncRequest(accountingSync.dialogRequest())} />
          ) : null}
          <ArLoadInvoiceEditAction />
        </DetailPageHeader>
        {/* Why the last sync to the accounting system failed — only then. */}
        <AccountingSyncFailureNotice
          sync={invoice.accounting_sync}
          className="shrink-0 bg-surface px-4 py-2"
        />
        <ArLoadInvoiceTab
          loadUuid={loadUuid}
          invoiceUuid={invoiceUuid}
          batchUuid={batchUuid}
          cardStyle="panel"
          accountingSync={accountingSync}
          invoiceDetailsAction={
            <Button
              variant="outline"
              className="h-9 shrink-0 gap-1.5 rounded-[10px] px-3"
              onClick={() => setIsPdfOpen(true)}
            >
              <IconShare06 className="size-4" aria-hidden="true" />
              View in PDF
            </Button>
          }
        />
      </div>

      <PdfViewerSheet
        open={isPdfOpen}
        onOpenChange={setIsPdfOpen}
        title={`Invoice ${title}`}
        description={
          invoice.load.load_number?.trim()
            ? `Load ${invoice.load.load_number}`
            : "Rendered from the load's current charges."
        }
        downloadFileName={`invoice-${invoice.invoice_number?.trim() || invoice.load.load_number?.trim() || loadUuid}`}
        fetchPdf={fetchInvoicePdf}
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </ArLoadInvoiceEditProvider>
  );
}
