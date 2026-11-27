"use client";

import { useState, type ReactNode } from "react";

import { useBreadcrumbLabel } from "@/shared/hooks";
import {
  SafetyMainColumn,
  SafetyMainRow,
  SafetyMainSection,
  SafetyRecordFrame,
  SafetyRecordRailSkeleton,
  SafetyRecordTabs,
  SafetyRecordTabsSkeleton,
  useSafetyRecordTab,
} from "@/entities/safety";
import { ConfirmDialog, ReportingBoundary, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { NotInSelectionFallback } from "@/shared/ui/error-boundary";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";
import { isNotFoundError } from "@/shared/lib/errors";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import {
  useDeleteInspectionMutation,
  useInspectionCloseOutQuery,
  useInspectionDetailQuery,
} from "../../hooks";
// `RepairsSection` (`../../repairs`) is superseded by the close-out below and kept, unmounted, for review.
import { CLOSE_OUT_ANCHOR } from "../../lib/close-out";
import { InspectionFormDialog } from "../inspection-form-dialog";
import { InspectionActivityFeed } from "./activity/inspection-activity-feed";
import { INSPECTION_DETAIL_TABS } from "./inspection-detail-tabs";
import { InspectionHeadActions } from "./inspection-head-actions";
import { InspectionDeadlines } from "./main/inspection-deadlines";
import { InspectionFigureCards } from "./main/inspection-figure-cards";
import { InspectionLinkedRecords } from "./main/inspection-linked-records";
import { InspectionMainSkeleton } from "./main/inspection-main-skeleton";
import { InspectionPayCard } from "./main/inspection-pay-card";
import { InspectionPayCloseout } from "./main/inspection-pay-closeout";
import { InspectionPoints } from "./main/inspection-points";
import { InspectionStanding } from "./main/inspection-standing";
import { InspectionViolationsTable } from "./main/inspection-violations-table";
import { InspectionRail } from "./rail/inspection-rail";

export interface InspectionDetailViewProps {
  uuid: string;
  /** Back navigation (header arrow + error state button). */
  onBack: () => void;
  /** Navigate away after a successful delete. */
  onDeleted: () => void;
  /**
   * The Documents tab (the folder tiles), injected from the app layer — a
   * feature may not import another feature. Omitted → no Documents tab.
   */
  filesSlot?: ReactNode;
  /**
   * The Tasks tab (the task board's cards linked to the inspection), injected
   * from the app layer, given the inspection's company — a new card is made
   * in it. Omitted, or without `task:read` → no Tasks tab.
   */
  tasksSlot?: (companyUuid: string | null) => ReactNode;
  /** `?section=repairs` — scroll to the repairs (the violations table, `#close-out`) once it loads. */
  focusRepairs?: boolean;
}

/**
 * Inspection detail page (Figma 2178:177036, plan docs/tasks/inspection-detail-redesign.md):
 * the Safety record frame — the 54px header (back, report number, Edit ·
 * Delete · Close out), the Main · Activity · Tasks · Documents tab strip
 * (`?tab=`, Main by default), then the active tab beside the 412px rail.
 *
 * Main: the four cards and the violations table, then today's close-out (the
 * deadline, the signature, the state return), the map + Driver info row,
 * DataQs and Compensation until the plan's steps give each its new place.
 */
export function InspectionDetailView({
  uuid,
  onBack,
  onDeleted,
  filesSlot,
  tasksSlot,
  focusRepairs = false,
}: InspectionDetailViewProps) {
  const { data, isLoading, isError, error, refetch } = useInspectionDetailQuery(uuid);
  // The close-out: Close out, the cards and the violations' repairs (one cached query).
  const { data: closeOut, isPending: closeOutPending } = useInspectionCloseOutQuery(uuid);
  const deleteMutation = useDeleteInspectionMutation();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const canReadTasks = useCan(PERMISSIONS.TASK_READ);
  const visibleTabs = INSPECTION_DETAIL_TABS.filter(
    (tab) =>
      (tab.value !== "documents" || Boolean(filesSlot)) &&
      (tab.value !== "tasks" || (Boolean(tasksSlot) && canReadTasks)),
  );
  const { activeTab, tabHref } = useSafetyRecordTab(
    visibleTabs.map((tab) => tab.value),
    "main",
  );

  useBreadcrumbLabel(uuid, data?.report_number || (data ? "Inspection" : undefined));

  const handleConfirmDelete = async () => {
    try {
      await deleteMutation.mutateAsync(uuid);
      showSuccessToast("Inspection deleted.");
      setDeleteOpen(false);
      onDeleted();
    } catch (error) {
      logger.captureException(error, { source: "inspection/delete" });
      showApiErrorToast(error, "Couldn't delete the inspection.");
    }
  };

  if (isLoading) {
    return (
      <SafetyRecordFrame
        title="Inspection"
        onBack={onBack}
        // Edit · ⋮ · Close out's place, so the header doesn't jump when they arrive.
        actions={<Skeleton className="h-9 w-[220px] rounded-xl" />}
        tabs={<SafetyRecordTabsSkeleton count={visibleTabs.length} />}
      >
        <DetailTabColumns className="pt-1" rail={<SafetyRecordRailSkeleton rows={[9, 2, 4, 2]} />}>
          {activeTab === "main" ? (
            <InspectionMainSkeleton />
          ) : (
            <Skeleton className="h-80 rounded-none xl:h-auto xl:min-h-full" />
          )}
        </DetailTabColumns>
      </SafetyRecordFrame>
    );
  }

  // A 404 under a company selection: the inspection may belong to an unselected company.
  if (isError && isNotFoundError(error)) {
    return (
      <NotInSelectionFallback
        title="Inspection not found in the selected companies"
        backHref="/safety/inspection"
        className="flex-1"
      />
    );
  }

  if (isError || !data) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This inspection could not be loaded.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void refetch()}>Try again</Button>
          <Button variant="outline" onClick={onBack}>
            <IconArrowNarrowLeft className="mr-2 size-4" aria-hidden="true" /> Back to inspections
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SafetyRecordFrame
      title={data.report_number ?? "Inspection"}
      onBack={onBack}
      actions={
        <InspectionHeadActions
          inspectionUuid={uuid}
          closeOut={closeOut}
          onEdit={() => setEditOpen(true)}
          onDelete={() => setDeleteOpen(true)}
        />
      }
      tabs={
        <SafetyRecordTabs
          label="Inspection sections"
          tabs={visibleTabs}
          active={activeTab}
          tabHref={tabHref}
        />
      }
    >
      <DetailTabColumns
        className="pt-1"
        // Every tab keeps the inspection's rail, as the claim page does.
        rail={<InspectionRail inspection={data} closeOut={closeOut} />}
      >
        {activeTab === "main" ? (
          <SafetyMainColumn>
            <SafetyMainSection label="Overview" name="inspection-main-cards">
              <InspectionFigureCards
                inspection={data}
                closeOut={closeOut}
                closeOutPending={closeOutPending}
              />
            </SafetyMainSection>
            <SafetyMainSection
              label="Violations"
              name="inspection-main-violations"
              id={CLOSE_OUT_ANCHOR}
            >
              <InspectionViolationsTable
                inspection={data}
                closeOut={closeOut}
                isLoading={closeOutPending}
                focus={focusRepairs}
              />
            </SafetyMainSection>
            <SafetyMainRow>
              <InspectionStanding inspectionUuid={uuid} closeOut={closeOut} />
              <InspectionDeadlines inspection={data} closeOut={closeOut} />
            </SafetyMainRow>
            <SafetyMainRow>
              <InspectionPoints inspection={data} />
              <InspectionLinkedRecords inspection={data} closeOut={closeOut} />
            </SafetyMainRow>
            <SafetyMainRow>
              <InspectionPayCard inspection={data} />
              <InspectionPayCloseout inspection={data} />
            </SafetyMainRow>
          </SafetyMainColumn>
        ) : activeTab === "activity" ? (
          <ReportingBoundary name="inspection-activity" variant="compact" fallbackClassName="m-3">
            <InspectionActivityFeed inspectionUuid={uuid} />
          </ReportingBoundary>
        ) : activeTab === "tasks" ? (
          <ReportingBoundary name="inspection-tasks" variant="compact" fallbackClassName="m-3">
            {tasksSlot?.(data.company?.uuid ?? null)}
          </ReportingBoundary>
        ) : (
          <div className="flex flex-col bg-surface xl:min-h-full">
            <ReportingBoundary name="inspection-files" variant="compact" fallbackClassName="m-3">
              {filesSlot}
            </ReportingBoundary>
          </div>
        )}
      </DetailTabColumns>

      <InspectionFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        mode="edit"
        inspection={data}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Are you sure you want to delete this inspection?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </SafetyRecordFrame>
  );
}
