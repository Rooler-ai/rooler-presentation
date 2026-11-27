"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { AR_BATCH_EXPORT_COLUMNS, ArInvoicesTable } from "@/features/accounting/ar";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { AgingReportTable, InvoiceSummaryTable } from "@/features/reports-receivables";
import { ArReceivableBatchesScreen } from "@/widgets/ar-send-to-posting";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";

import { ArBatchHistoryDetail } from "./ar-batch-history-detail";
import { ArBatchHistoryTable } from "./ar-batch-history-table";
import { ArReconciliationsTable } from "./ar-reconciliations-table";
import { AvailableLoadsTable } from "./available-loads-table";

/** Query param that deep-links the active tab. Absent → For Review. */
const TAB_PARAM = "tab";

/**
 * Query param holding the batch the Batch history tab is drilled into. Absent → the list.
 * Only meaningful alongside `?tab=batch-history`; switching tabs drops it.
 */
const BATCH_PARAM = "batch";

const AR_TABS = [
  { value: "for-review", label: "For Review" },
  { value: "batch-history", label: "Batch history" },
  { value: "invoices", label: "Invoices" },
  { value: "reconciliation", label: "Reconciliation" },
  { value: "invoice-reports", label: "Invoice Reports" },
  { value: "aging", label: "Aging" },
] as const;

type ArTabValue = (typeof AR_TABS)[number]["value"];

/**
 * Tabs pulled from the strip until their redesign lands — both are being
 * rebuilt into something different, and what is here now must not reach users
 * while we ship around it. They stay wired below (and keep their `?tab=` value)
 * so putting them back is deleting a line from this list; until then the param
 * does not resolve, so a stale link falls through to For Review rather than
 * opening a screen nobody is supposed to see.
 */
const HIDDEN_AR_TABS: readonly ArTabValue[] = ["invoice-reports", "aging"];

const isArTabValue = (value: string | null): value is ArTabValue =>
  AR_TABS.some((tab) => tab.value === value) && !HIDDEN_AR_TABS.includes(value as ArTabValue);

export function ArReceivableTabs() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const tabParam = searchParams.get(TAB_PARAM);
  const activeTab: ArTabValue = isArTabValue(tabParam) ? tabParam : "for-review";

  // Which batch the Batch history tab is drilled into — read straight off the URL so the
  // detail is linkable and survives a reload. Guarded by the tab: a stale `?batch=` left on
  // another tab's URL must not drill in.
  const openBatchUuid = activeTab === "batch-history" ? searchParams.get(BATCH_PARAM) : null;

  const setOpenBatchUuid = (batchUuid: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(TAB_PARAM, "batch-history");
    if (batchUuid) params.set(BATCH_PARAM, batchUuid);
    else params.delete(BATCH_PARAM);
    // `push`, not `replace`: browser back should walk out of the batch, not off the page.
    router.push(`${pathname}?${params.toString()}`);
  };

  // Aging drill-down: a customer row lands on the Invoices tab pre-filtered to
  // that broker. The `filters` param is the same JSON `useUrlFilterRules`
  // round-trips, so the filter panel opens showing the Customer chip. Aging
  // rows are per (company, broker) under several companies: the row's company
  // narrows the invoices too, as a filter inside the selection — `?company=`
  // (the page's selection) is left alone.
  const openCustomerInvoices = (brokerUuid: string, companyUuid?: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(TAB_PARAM, "invoices");
    params.delete(BATCH_PARAM);
    params.set(
      "filters",
      JSON.stringify({
        "load.broker.uuid": { $eq: brokerUuid },
        ...(companyUuid ? { "company.uuid": { $eq: companyUuid } } : {}),
      }),
    );
    router.push(`${pathname}?${params.toString()}`);
  };

  // Each tab deep-links via `?tab=`, preserving any other params already on the URL.
  const buildHref = (tab: ArTabValue) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(TAB_PARAM, tab);
    // The open batch belongs to Batch history — leaving the tab closes it.
    params.delete(BATCH_PARAM);
    return `${pathname}?${params.toString()}`;
  };

  const tabs = AR_TABS.filter((tab) => !HIDDEN_AR_TABS.includes(tab.value)).map((tab) => ({
    href: buildHref(tab.value),
    label: tab.label,
  }));

  // Exporting the open batch from For Review's Batch loads panel — same `ar_batches` entry
  // the Batch history list and detail export from, scoped to the one batch via `row_uuids`.
  const { onExport, isExportDisabled } = useTableExport(
    EXPORT_TABLE_KEYS.ar_batches,
    AR_BATCH_EXPORT_COLUMNS,
  );

  // The Invoices tab's own "Export" button — wired here (not inside
  // `ArInvoicesTable`) so the feature doesn't import the data-export feature
  // directly; features may not cross-import (FSD).
  const {
    onExport: onExportInvoices,
    onExportAll: onExportAllInvoices,
    isExportDisabled: isInvoiceExportDisabled,
  } = useTableExport(EXPORT_TABLE_KEYS.ar_invoices);

  return (
    // The tenant shell pads every page by 16/24/32px, but this screen's Figma frame sits
    // flush against the content area and insets its own content by 16px, with the tab
    // underline running full-bleed. Cancel the shell's horizontal padding *and* its top
    // padding (so the title sits flush per Figma 275:17988), re-applying 16px inside; the
    // height gains back the cancelled top padding so the bottom edge stays put.
    <div className="-mx-4 -mt-4 flex h-[calc(100vh-7.5rem)] min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6 lg:h-[calc(100vh-7rem)]">
      <h1 className="shrink-0 px-4 py-[11px] text-xl/8 font-medium text-label">
        Accounts receivable
      </h1>

      <SectionRouteTabs
        className="px-4"
        aria-label="Accounts receivable"
        variant="underline"
        tabs={tabs}
        activeHref={buildHref(activeTab)}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {activeTab === "for-review" ? (
          // Insets each of its own blocks by 16px instead, so the resize divider between the
          // batch loads and completed loads panels can run full-bleed. Padding here would clip it.
          <ArReceivableBatchesScreen
            secondaryContent={<AvailableLoadsTable />}
            onExportBatch={(uuid) => onExport([uuid])}
            isExportDisabled={isExportDisabled}
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
            {activeTab === "batch-history" ? (
              openBatchUuid ? (
                <ArBatchHistoryDetail
                  batchUuid={openBatchUuid}
                  onBack={() => setOpenBatchUuid(null)}
                />
              ) : (
                <ArBatchHistoryTable onOpenBatch={setOpenBatchUuid} />
              )
            ) : activeTab === "reconciliation" ? (
              <ArReconciliationsTable />
            ) : activeTab === "invoice-reports" ? (
              <InvoiceSummaryTable />
            ) : activeTab === "aging" ? (
              <AgingReportTable onOpenCustomerInvoices={openCustomerInvoices} />
            ) : (
              <ArInvoicesTable
                onExport={onExportInvoices}
                onExportAll={onExportAllInvoices}
                isExportDisabled={isInvoiceExportDisabled}
                /* A row's Batch number drills into that batch on the Batch
                   history tab — the same place the batch list opens. */
                onOpenBatch={setOpenBatchUuid}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
