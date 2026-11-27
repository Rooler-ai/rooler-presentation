"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import {
  WorkOrderLineItemsTable,
  WorkOrdersTable,
  WORK_ORDER_TABS,
  isWorkOrderTabValue,
} from "@/features/work-orders";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";
import { useTabbedTableToolbar } from "@/widgets/section-table-command-bar";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopedHref } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";

const TAB_PARAM = "tab";

/**
 * Work orders — All / Active / Overdue over the one work orders list, the same
 * shape as Load management and Trucks: every tab is a filter on the same
 * endpoint, deep-linked through `?tab=`, and the toolbar's own filter panel
 * narrows further within whichever tab is open.
 *
 * WO Line Items is the exception: parts and labor live on their own endpoint
 * (BAC-329), so that tab swaps the table rather than narrowing this one. Both
 * share the toolbar, so the tabs stay put as the content changes.
 */
function WorkOrdersPageContent() {
  const router = useScopedRouter();
  const scopedHref = useScopedHref();
  const canCreate = useCan(PERMISSIONS.WORK_ORDER_CREATE);
  const searchParams = useSearchParams();
  const tabParam = searchParams.get(TAB_PARAM);
  const activeTab = isWorkOrderTabValue(tabParam) ? tabParam : "all";

  // `work_orders` mirrors `GET /fleet/work-orders`: the board's filters / sort /
  // search go as `query`, a checkbox selection as `row_uuids`. No strict column
  // list yet — the dialog offers every column the export registry declares.
  const { onExport, onExportAll, isExportDisabled } = useTableExport(EXPORT_TABLE_KEYS.work_orders);

  const renderToolbar = useTabbedTableToolbar({
    param: TAB_PARAM,
    tabs: WORK_ORDER_TABS,
    activeTab,
    ariaLabel: "Work orders",
    variant: "underline",
    // The filter button and the Truck / Trailer / Driver quick filters belong
    // beside the tabs, not bunched with search at the right edge.
    stretchToolbar: true,
  });

  return (
    // Edge to edge: the tenant shell's padding is cancelled here and
    // reapplied around the table, as on every other section list.
    <SectionPage>
      <SectionPageHeader title="Work orders" />
      {/* The page header standard (docs/guides/detail-view-standard.md): the
          rule, 4px of the secondary background, then one white panel holding
          the grid — its toolbar (with the filter tabs) keeps its own inset. */}
      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
        <div className="flex min-h-0 flex-1 flex-col bg-surface p-3">
          {activeTab === "line-items" ? (
            <WorkOrderLineItemsTable
              renderToolbar={renderToolbar}
              onOpenWorkOrder={(uuid) => router.push(`/fleet/work-orders/${uuid}`)}
            />
          ) : (
            <WorkOrdersTable
              tab={activeTab}
              renderToolbar={renderToolbar}
              showSummary
              searchable
              enableSelection
              onExport={onExport}
              onExportAll={onExportAll}
              isExportDisabled={isExportDisabled}
              newWorkOrderHref={canCreate ? scopedHref("/fleet/work-orders/new") : undefined}
              onOpenWorkOrder={(uuid) => router.push(`/fleet/work-orders/${uuid}`)}
            />
          )}
        </div>
      </div>
    </SectionPage>
  );
}

export default function WorkOrdersPage() {
  return (
    <Suspense fallback={<div>Loading…</div>}>
      <WorkOrdersPageContent />
    </Suspense>
  );
}
