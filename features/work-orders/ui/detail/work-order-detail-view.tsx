"use client";

import type { ReactNode } from "react";

import { CompensationsSection } from "@/entities/compensations";
import { useRecordTab } from "@/shared/hooks/use-record-tab";
import { getErrorMessage } from "@/shared/lib/errors";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DetailPageHeader,
  NotesRailCard,
  PageHeaderTabs,
  PageHeaderTabsSkeleton,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconArrowNarrowLeft, IconCheckCircle, IconEdit02 } from "@/shared/ui/icons";

import { useApproveWorkOrderMutation, useWorkOrderDetailQuery } from "../../hooks";
import { useWorkOrderEditMode } from "./edit/use-work-order-edit-mode";
import { WorkOrderAssignmentEditCard } from "./edit/work-order-assignment-edit-card";
import { WorkOrderBillingEditCard } from "./edit/work-order-billing-edit-card";
import { WorkOrderGeneralEditPanel } from "./edit/work-order-general-edit-panel";
import { WorkOrderLocationEditCard } from "./edit/work-order-location-edit-card";
import { WorkOrderActivityFeed } from "./work-order-activity-feed";
import { WorkOrderAssignmentCard } from "./work-order-assignment-card";
import { WORK_ORDER_DETAIL_TAB_VALUES, WORK_ORDER_DETAIL_TABS } from "./work-order-detail-tabs";
import { WorkOrderGeneralCard } from "./work-order-general-card";
import { WorkOrderLineItemsSection } from "./work-order-line-items-section";
import { WorkOrderLocationSection } from "./work-order-location-section";
import { WorkOrderRepairedViolationsSection } from "./work-order-repaired-violations-section";
import { WorkOrderPaymentsPanel } from "./payments/work-order-payments-panel";

export interface WorkOrderDetailViewProps {
  uuid: string;
  /** Back navigation (header arrow + error state button). */
  onBack: () => void;
  /**
   * The Documents tab — `EntityDocumentTiles` over the work order's folders,
   * injected from the app layer (a feature may not import a widget).
   */
  documentsSlot?: ReactNode;
  /**
   * The notice over Main when the work order's truck has a roadside
   * inspection with defects still to fix — `TruckCloseOutNotice` of the
   * truck, injected from the app layer for the same reason. Called with the
   * truck's uuid once the work order is loaded; a work order without a truck
   * never asks.
   */
  inspectionNoticeSlot?: (truckUuid: string) => ReactNode;
}

/**
 * Work order detail page (Figma 6559:127959, the Payments tab 6690:152775):
 * the page header standard with its tabs (Main · Payments · Activity ·
 * Documents, `?tab=`), the WO number and the Approved
 * badge on the left, Approve / Edit or Cancel / Save on the right (status
 * itself lives in the General card). The body is `DetailTabColumns`: the
 * tab's column beside the rail every tab keeps — the General card (the
 * general edit panel while editing), then Notes running to the bottom
 * (`NotesRailCard boxed`). Main: the inspection notice when the truck has
 * repairs due, the map (Location & tracking) beside Assignment (in edit mode
 * the Shop-address form and Billing stack in that slot — Billing has no view
 * card of its own), then Line Items, Repaired violations and Compensation.
 * Payments is the payments to the shop and the work order's bills
 * (`WorkOrderPaymentsPanel`, BAC-522). Activity is the shared event-log feed, Documents
 * the folder tiles. Editing happens on Main: Edit from another tab brings it
 * up.
 */
export function WorkOrderDetailView({
  uuid,
  onBack,
  documentsSlot,
  inspectionNoticeSlot,
}: WorkOrderDetailViewProps) {
  const { data: workOrder, isLoading, isError } = useWorkOrderDetailQuery(uuid);
  const approve = useApproveWorkOrderMutation();
  const edit = useWorkOrderEditMode(workOrder);
  const canUpdate = useCan(PERMISSIONS.WORK_ORDER_UPDATE);
  const { activeTab, tabHref, goToTab } = useRecordTab(WORK_ORDER_DETAIL_TAB_VALUES, "main");

  const handleApprove = async () => {
    if (!workOrder) return;
    try {
      await approve.mutateAsync(workOrder.uuid);
      showSuccessToast("Work order approved.");
    } catch (err: unknown) {
      showErrorToast(getErrorMessage(err));
    }
  };

  const startEditing = () => {
    goToTab("main");
    edit.startEditing();
  };

  const tabs = (
    <PageHeaderTabs
      label="Work order sections"
      tabs={WORK_ORDER_DETAIL_TABS.map((tab) => ({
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
          title="Work Order"
          onBack={onBack}
          tabs={<PageHeaderTabsSkeleton count={WORK_ORDER_DETAIL_TABS.length} />}
        >
          {/* Edit's place, so the header doesn't jump when it arrives. */}
          <Skeleton className="h-9 w-[70px] rounded-[10px]" />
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

  if (isError || !workOrder) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This work order could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <IconArrowNarrowLeft className="mr-2 size-4" aria-hidden="true" /> Back to work orders
        </Button>
      </div>
    );
  }

  const actions = edit.isEditing ? (
    <>
      <Button
        variant="outline"
        className="h-9 rounded-[10px] px-4"
        onClick={edit.cancelEditing}
        disabled={edit.isSaving}
      >
        Cancel
      </Button>
      <Button
        className="h-9 rounded-[10px] px-4"
        onClick={() => void edit.submitEdit()}
        disabled={edit.isSaving}
      >
        {edit.isSaving ? <Spinner className="size-4" /> : null}
        Save
      </Button>
    </>
  ) : (
    <>
      {!workOrder.is_approved ? (
        <Can permission={PERMISSIONS.WORK_ORDER_UPDATE}>
          <Button
            variant="outline"
            className="h-9 rounded-[10px] border-emerald-600 bg-emerald-600 px-3 text-white hover:bg-emerald-700 hover:text-white"
            onClick={() => void handleApprove()}
            disabled={approve.isPending}
          >
            {approve.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <IconCheckCircle className="size-4" aria-hidden="true" />
            )}
            Approve
          </Button>
        </Can>
      ) : null}
      {canUpdate ? (
        <Button variant="outline" className="h-9 rounded-[10px] px-3" onClick={startEditing}>
          <IconEdit02 className="size-4" aria-hidden="true" />
          Edit
        </Button>
      ) : null}
    </>
  );

  const rail = (
    <div className="flex flex-col gap-1 xl:min-h-full">
      {edit.isEditing ? (
        <WorkOrderGeneralEditPanel
          form={edit.forms.general}
          companyUuid={workOrder.company.uuid}
          siteName={workOrder.site?.name}
        />
      ) : (
        <WorkOrderGeneralCard workOrder={workOrder} />
      )}
      <NotesRailCard boxed ownerType="work_orders" ownerUuid={uuid} />
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      <DetailPageHeader
        title={`Work Order ${workOrder.work_order_number ?? ""}`}
        onBack={onBack}
        statusSlot={
          workOrder.is_approved ? (
            <Badge className="h-5 rounded-md bg-emerald-500/10 px-1.5 text-[10px] font-semibold uppercase text-emerald-600">
              Approved
            </Badge>
          ) : null
        }
        tabs={tabs}
      >
        {actions}
      </DetailPageHeader>

      <DetailTabColumns className="pt-1" rail={rail}>
        {activeTab === "main" ? (
          <>
            {workOrder.truck && inspectionNoticeSlot
              ? inspectionNoticeSlot(workOrder.truck.uuid)
              : null}

            {/* The frame's top row (6559:143808): the 412px map card beside the
                assignment grid taking the rest; the edit cards keep their halves. */}
            <div className="flex flex-col items-stretch gap-1 lg:flex-row">
              {edit.isEditing ? (
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <WorkOrderLocationEditCard form={edit.forms.location} />
                  <WorkOrderBillingEditCard form={edit.forms.billing} />
                </div>
              ) : (
                <WorkOrderLocationSection
                  workOrder={workOrder}
                  className="min-w-0 lg:w-[412px] lg:shrink-0"
                />
              )}
              {edit.isEditing ? (
                <div className="min-w-0 flex-1">
                  <WorkOrderAssignmentEditCard
                    form={edit.forms.assignment}
                    companyUuid={workOrder.company.uuid}
                  />
                </div>
              ) : (
                <WorkOrderAssignmentCard workOrder={workOrder} className="min-w-0 flex-1" />
              )}
            </div>

            {/* The top row keeps its own height; the two tables split the
                column's remaining height between them (the user, 2026-11-06:
                the frame's bottom blocks run to the page bottom, never the page
                background), each table itself staying at its rows. */}
            <WorkOrderLineItemsSection workOrder={workOrder} className="flex-1" />

            <WorkOrderRepairedViolationsSection violations={workOrder.repaired_violations} />

            <CompensationsSection
              source="work_order"
              sourceUuid={workOrder.uuid}
              className="flex-1"
              defaultDriver={
                workOrder.driver
                  ? { uuid: workOrder.driver.uuid, name: workOrder.driver.full_name }
                  : null
              }
            />
          </>
        ) : activeTab === "payments" ? (
          // Keyed per tab: the boundaries sit in the same slot, and without a
          // key React would carry one instance (and a caught error) across.
          <ReportingBoundary
            key="payments"
            name="work-order-payments"
            variant="compact"
            fallbackClassName="h-64"
          >
            <WorkOrderPaymentsPanel workOrder={workOrder} />
          </ReportingBoundary>
        ) : activeTab === "activity" ? (
          <ReportingBoundary
            key="activity"
            name="work-order-activity"
            variant="compact"
            fallbackClassName="h-64"
          >
            <WorkOrderActivityFeed workOrderUuid={uuid} />
          </ReportingBoundary>
        ) : (
          <ReportingBoundary
            key="documents"
            name="work-order-documents"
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
