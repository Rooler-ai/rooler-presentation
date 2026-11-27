"use client";

import { useCallback } from "react";

import { useScopedRouter } from "@/shared/ui";
import { useDriverDetailQuery } from "@/features/drivers";
import { IssuesBoard } from "@/features/fleet-issues";
import { PtiOccurrencesBoard } from "@/features/fleet-pti";
import { WorkOrdersTable } from "@/features/work-orders";
import { DetailPageSection } from "@/shared/ui/detail";

import { DriverAssignmentHistory } from "./driver-assignment-history";
import { DriverAssignmentsPanel } from "./driver-assignments-panel";
import { DriverExpenseChart } from "./driver-expense-chart.lazy";

export type DriverFleetTabProps = {
  driverUuid: string;
};

/**
 * Fleet tab of the driver detail page (Figma 1425:107146): a wide left column
 * of the driver's fleet activity — spend, work orders, tasks and PTI — beside a
 * 412px rail holding their current assignment and its history.
 *
 * Each table reuses the one already built for its domain, scoped to this driver
 * and stripped of its toolbar, since the design shows a bare title over a bare
 * table. The rail reads the driver record for its current assignment and
 * `/drivers/{uuid}/vehicle-history` for the timeline below it.
 */
export function DriverFleetTab({ driverUuid }: DriverFleetTabProps) {
  const router = useScopedRouter();

  const { data: driver, isLoading: isDriverLoading } = useDriverDetailQuery(driverUuid);

  const openWorkOrder = useCallback(
    (uuid: string) => {
      router.push(`/fleet/work-orders/${uuid}`);
    },
    [router],
  );

  return (
    // Two independent scroll regions from `lg` up, like the Main tab's body and
    // sidebar: the rail keeps the current assignment in view while the tables
    // beside it are scrolled. Stacked below `lg` it is one column in the same
    // order, so the tab scrolls as a whole instead.
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary lg:flex-row lg:overflow-hidden">
      <div className="flex min-w-0 flex-col gap-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <DetailPageSection title="Expense">
          <DriverExpenseChart driverUuid={driverUuid} />
        </DetailPageSection>

        <DetailPageSection title="Work Orders" maxRows={3}>
          <WorkOrdersTable
            driverUuid={driverUuid}
            hideToolbar
            autoHeight
            onOpenWorkOrder={openWorkOrder}
          />
        </DetailPageSection>

        <DetailPageSection title="Issues" maxRows={1}>
          <IssuesBoard
            driverUuid={driverUuid}
            hideToolbar
            autoHeight
            filtersParamKey="issue_filters"
          />
        </DetailPageSection>

        <DetailPageSection title="PTI" maxRows={4}>
          <PtiOccurrencesBoard
            driverUuid={driverUuid}
            hideToolbar
            autoHeight
            // App-relative: the board's own links scope it (it appends the uuid itself).
            basePath="/fleet/pti/inspections"
          />
        </DetailPageSection>
      </div>

      <div className="flex min-w-0 flex-col gap-1 lg:min-h-0 lg:w-[412px] lg:shrink-0 lg:overflow-y-auto">
        <DetailPageSection title="Assignments">
          <DriverAssignmentsPanel driver={driver} isLoading={isDriverLoading} />
        </DetailPageSection>

        <DetailPageSection title="Assignment history">
          <DriverAssignmentHistory driverUuid={driverUuid} />
        </DetailPageSection>
      </div>
    </div>
  );
}
