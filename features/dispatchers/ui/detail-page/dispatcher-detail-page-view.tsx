"use client";

import type { ReactNode } from "react";

import { dispatcherDisplayName, useDispatcherDetailQuery } from "@/entities/dispatcher";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { useRecordTab } from "@/shared/hooks/use-record-tab";
import { isNotFoundError } from "@/shared/lib";
import {
  DetailPageHeader,
  NotesRailCard,
  PageHeaderTabs,
  PageHeaderTabsSkeleton,
} from "@/shared/ui";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { NotInSelectionFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import { useDispatcherPeriod } from "../../hooks/use-dispatcher-period";

import { DispatcherActivityFeed } from "./dispatcher-activity-feed";
import { DispatcherDetailsCard } from "./dispatcher-details-card";
import { DISPATCHER_DETAIL_TAB_VALUES, DISPATCHER_DETAIL_TABS } from "./dispatcher-detail-tabs";
import { DispatcherGrossNetChart } from "./dispatcher-gross-net-chart";
import { DispatcherKpiStrip } from "./dispatcher-kpi-strip";
import { DispatcherPeriodSelect } from "./dispatcher-period-select";

export type DispatcherDetailPageViewProps = {
  /** The member's USER uuid — what `GET /dispatchers/{uuid}` takes. */
  dispatcherUuid: string;
  /** Back navigation (header arrow + error state button). */
  onBack: () => void;
  /**
   * The Dispatcher Gross board, under the KPI strip and the Gross & Net chart
   * this view renders itself on the Main tab. Injected from the app layer
   * because the board is the calendar feature's view, which a feature may not
   * import (FSD).
   */
  performanceSlot?: ReactNode;
  /**
   * The Documents tab: the member's folders (Contracts · Certificates · Other,
   * BAC-518) as `EntityDocumentTiles ownerType="dispatchers"` — injected from
   * the app layer because a feature may not import the widget (FSD).
   */
  documentsSlot?: ReactNode;
};

/**
 * Dispatcher detail page (Figma 3579:64204): the page header with its tabs
 * (Main · Activity · Documents, `?tab=`) and the month picker that drives
 * every figure, over a two-column body — the tab's column beside the rail
 * every tab keeps: the Dispatch Information card, then Notes running to the
 * bottom (6564:144127). Main is the performance view (the strip, the chart,
 * the board); Activity is the member's event log, Documents the folders the
 * app layer injects — notes, log and folders all on the member's user uuid
 * (BAC-515).
 */
export function DispatcherDetailPageView({
  dispatcherUuid,
  onBack,
  performanceSlot,
  documentsSlot,
}: DispatcherDetailPageViewProps) {
  const { period, setMonth } = useDispatcherPeriod();
  const { activeTab, tabHref } = useRecordTab(DISPATCHER_DETAIL_TAB_VALUES, "main");
  const { data: dispatcher, isLoading, isError, error } = useDispatcherDetailQuery(dispatcherUuid);
  const name = dispatcher ? dispatcherDisplayName(dispatcher) : null;
  useBreadcrumbLabel(dispatcherUuid, name);

  const tabs = (
    <PageHeaderTabs
      label="Dispatcher sections"
      tabs={DISPATCHER_DETAIL_TABS.map((tab) => ({
        href: tabHref(tab.value),
        label: tab.label,
        icon: tab.icon,
      }))}
      activeHref={tabHref(activeTab)}
    />
  );

  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
        <DetailPageHeader
          title="Dispatcher"
          onBack={onBack}
          tabs={<PageHeaderTabsSkeleton count={DISPATCHER_DETAIL_TABS.length} />}
        >
          {/* The month picker's place, so the header doesn't jump when it arrives. */}
          <Skeleton className="h-9 w-[220px] rounded-[10px]" />
        </DetailPageHeader>
        <DetailTabColumns
          className="pt-1"
          rail={<Skeleton className="h-64 rounded-none xl:h-full" />}
        >
          <Skeleton className="h-80 rounded-none xl:h-auto xl:min-h-full" />
        </DetailTabColumns>
      </div>
    );
  }

  // The detail is selection-scoped: a member with no access to any selected
  // company is a 404, not an error — the fallback offers to widen the
  // selection, and the scope-keyed query refetches on its own.
  if (isError && isNotFoundError(error)) {
    return (
      <NotInSelectionFallback
        title="Dispatcher not found in the selected companies"
        description="This member may dispatch for a company that isn't selected, or no longer dispatches for your organization."
        backHref="/hr/dispatchers"
        className="m-4"
      />
    );
  }

  if (isError || !dispatcher) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This dispatcher could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <IconArrowNarrowLeft className="mr-2 size-4" aria-hidden="true" /> Back to dispatchers
        </Button>
      </div>
    );
  }

  const rail = (
    <div className="flex flex-col gap-1 xl:min-h-full">
      <DispatcherDetailsCard dispatcher={dispatcher} />
      <NotesRailCard boxed ownerType="dispatchers" ownerUuid={dispatcherUuid} />
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      <DetailPageHeader title={name || "Dispatcher"} onBack={onBack} tabs={tabs}>
        <DispatcherPeriodSelect month={period.month} onChange={setMonth} />
      </DetailPageHeader>

      <DetailTabColumns className="pt-1" rail={rail}>
        {activeTab === "main" ? (
          <>
            <DispatcherKpiStrip dispatcherUuid={dispatcherUuid} period={period} />
            <DispatcherGrossNetChart dispatcherUuid={dispatcherUuid} period={period} />
            {performanceSlot}
          </>
        ) : activeTab === "activity" ? (
          // Keyed per tab: the two boundaries sit in the same slot, and without
          // a key React would carry one instance (and a caught error) across.
          <ReportingBoundary
            key="activity"
            name="dispatcher-activity"
            variant="compact"
            fallbackClassName="h-64"
          >
            <DispatcherActivityFeed dispatcherUuid={dispatcherUuid} />
          </ReportingBoundary>
        ) : (
          <ReportingBoundary
            key="documents"
            name="dispatcher-documents"
            variant="compact"
            fallbackClassName="h-64"
          >
            {documentsSlot}
          </ReportingBoundary>
        )}
      </DetailTabColumns>
    </div>
  );
}
