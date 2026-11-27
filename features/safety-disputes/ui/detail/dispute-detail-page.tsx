"use client";

import { useState } from "react";

import {
  SafetyMainColumn,
  SafetyMainPanelSkeleton,
  SafetyMainRow,
  SafetyMainSection,
  SafetyRecordFrame,
  SafetyRecordRailSkeleton,
  SafetyRecordTabs,
  SafetyRecordTabsSkeleton,
  useSafetyRecordTab,
} from "@/entities/safety";
import type { DisputeDetail } from "@/shared/api/generated/models";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { isNotFoundError } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ActivityFeedSection, DetailTabColumns } from "@/shared/ui/activity-feed";
import { DocumentSlotsGridCard } from "@/shared/ui/document-slots";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  CompactErrorFallback,
  NotInSelectionFallback,
  ReportingBoundary,
} from "@/shared/ui/error-boundary";
import { IconEdit02 } from "@/shared/ui/icons";

import { useDisputeDetailQuery } from "../../hooks/use-disputes-queries";
import { disputeTitle } from "../../lib/dispute-display";
import { DisputeActivity } from "./activity/dispute-activity";
import { DISPUTE_DETAIL_TABS } from "./dispute-detail-tabs";
import { EditDisputeDialog, WithdrawDisputeDialog } from "./dispute-dialogs";
import { DisputeDocuments } from "./documents/dispute-documents";
import { DisputeChangesPanel } from "./main/dispute-changes-panel";
import { DisputeContesting, DisputeContestingSkeleton } from "./main/dispute-contesting";
import { DisputeCourtPanel } from "./main/dispute-court-panel";
import { DisputeDataqsPanel } from "./main/dispute-dataqs-panel";
import { DisputeNextStep } from "./main/dispute-next-step";
import { DISPUTE_RAIL_SKELETON_ROWS, DisputeRail } from "./rail/dispute-rail";

const TAB_VALUES = DISPUTE_DETAIL_TABS.map((tab) => tab.value);

/** The header's 36px outline buttons (Figma 6258:103000). */
const HEAD_BUTTON = "h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none";

/** The court block's anchor — the next step's "Save the court result" scrolls to it. */
const COURT_SECTION_ID = "dispute-court";

/**
 * Main (Figma 6258:102480): the top panel — What we're contesting over the
 * fact strip —, the next step, then the row: Court (a ticket's, not in the
 * frame; left, as court comes first) | DataQs request | What it changes (the
 * backend's sentences, BAC-503; left out when it has none). A panel alone
 * takes the row; the row runs to the column's foot.
 */
function DisputeMain({ dispute, canWrite }: { dispute: DisputeDetail; canWrite: boolean }) {
  const hasDataqs =
    dispute.tracks.includes("dataqs") ||
    dispute.tracks.includes("dataqs_crash_review") ||
    Boolean(dispute.dataqs);
  const goToCourt = () =>
    document
      .getElementById(COURT_SECTION_ID)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  const changes = dispute.changes ?? [];
  // Stacked (under @4xl) only the row's last panel runs to the foot.
  const lastPanel = changes.length > 0 ? "changes" : hasDataqs ? "dataqs" : null;

  return (
    <SafetyMainColumn>
      <SafetyMainSection label="What we’re contesting" name="safety-dispute-contesting">
        <DisputeContesting dispute={dispute} />
      </SafetyMainSection>

      <SafetyMainSection label="Next step" name="safety-dispute-next-step">
        <DisputeNextStep dispute={dispute} canWrite={canWrite} onGoToCourt={goToCourt} />
      </SafetyMainSection>

      {dispute.court || hasDataqs || changes.length > 0 ? (
        <SafetyMainRow>
          {dispute.court ? (
            <DisputeCourtPanel dispute={dispute} canWrite={canWrite} id={COURT_SECTION_ID} />
          ) : null}
          {hasDataqs ? (
            <DisputeDataqsPanel
              dispute={dispute}
              canWrite={canWrite}
              grow={lastPanel === "dataqs"}
            />
          ) : null}
          {changes.length > 0 ? (
            <DisputeChangesPanel changes={changes} grow={lastPanel === "changes"} />
          ) : null}
        </SafetyMainRow>
      ) : (
        // The column still runs to the foot, as the record pages' do.
        <div aria-hidden className="flex-1 bg-surface" />
      )}
    </SafetyMainColumn>
  );
}

/** A tab's shape while the dispute loads. */
function TabSkeleton({ tab }: { tab: (typeof TAB_VALUES)[number] }) {
  if (tab === "main") {
    return (
      <SafetyMainColumn busy>
        <div className="flex flex-col gap-3 bg-surface p-3">
          <DisputeContestingSkeleton />
        </div>
        <div className="flex flex-col bg-surface p-3">
          <Skeleton className="h-[112px] rounded-2xl" />
        </div>
        <SafetyMainRow>
          <SafetyMainPanelSkeleton name="safety-dispute-dataqs-skeleton" title="DataQs request" />
        </SafetyMainRow>
      </SafetyMainColumn>
    );
  }
  if (tab === "documents") {
    return (
      <div aria-busy className="flex flex-col bg-surface xl:min-h-full">
        <DocumentSlotsGridCard
          title="Documents"
          isLoading
          slots={[]}
          skeletonCount={3}
          onOpen={() => undefined}
          className="p-4"
        />
      </div>
    );
  }
  return (
    <ActivityFeedSection isLoading className="xl:min-h-full">
      {null}
    </ActivityFeedSection>
  );
}

/**
 * A dispute's page (`/safety/disputes/{uuid}`; Figma 6258:102480; plan
 * docs/tasks/disputes-redesign.md): the Safety record frame — the 54px
 * header ("DSP-2026-019 · It didn't happen: …", Edit · Withdraw while open),
 * the Main · Activity · Documents tab strip (`?tab=`, Main by default), then
 * the tab beside the dispute's 412px rail, which every tab keeps. Every write
 * returns the fresh dispute, which replaces the cache.
 *
 * The host route cancels the shell padding; this renders edge to edge.
 */
export function DisputeDetailPage({ uuid, backHref }: { uuid: string; backHref: string }) {
  const canWrite = useCan(PERMISSIONS.DATAQS_WRITE);
  const { data: dispute, isPending, isError, error, refetch } = useDisputeDetailQuery(uuid);
  const [editing, setEditing] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const { activeTab, tabHref } = useSafetyRecordTab(TAB_VALUES, "main");

  const title = dispute ? disputeTitle(dispute) : "Dispute";
  useBreadcrumbLabel(uuid, dispute ? title : undefined);

  // A 404 under a company selection: the dispute may belong to an unselected company.
  if (isError && isNotFoundError(error)) {
    return (
      <NotInSelectionFallback
        title="Dispute not found in the selected companies"
        backHref="/safety/disputes"
        className="flex-1"
      />
    );
  }

  if (isError || isPending || !dispute) {
    return (
      <SafetyRecordFrame
        title="Dispute"
        backHref={backHref}
        // Edit · Withdraw's place, so the header doesn't jump when they arrive.
        actions={isError ? null : <Skeleton className="h-9 w-[161px] rounded-[10px]" />}
        tabs={isError ? null : <SafetyRecordTabsSkeleton count={DISPUTE_DETAIL_TABS.length} />}
      >
        {isError ? (
          <CompactErrorFallback
            message="Couldn’t load this dispute."
            onRetry={() => void refetch()}
            className="m-4 h-16"
          />
        ) : (
          <>
            <DetailTabColumns
              className="pt-1"
              rail={<SafetyRecordRailSkeleton rows={DISPUTE_RAIL_SKELETON_ROWS} />}
            >
              <TabSkeleton tab={activeTab} />
            </DetailTabColumns>
          </>
        )}
      </SafetyRecordFrame>
    );
  }

  const editable = canWrite && dispute.status === "open";

  return (
    <SafetyRecordFrame
      title={title}
      backHref={backHref}
      actions={
        editable ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className={HEAD_BUTTON}
              onClick={() => setEditing(true)}
            >
              <IconEdit02 className="size-4" aria-hidden />
              Edit
            </Button>
            <Button
              type="button"
              variant="outline"
              className={HEAD_BUTTON}
              onClick={() => setWithdrawing(true)}
            >
              Withdraw
            </Button>
          </div>
        ) : null
      }
      tabs={
        <SafetyRecordTabs
          label="Dispute sections"
          tabs={DISPUTE_DETAIL_TABS}
          active={activeTab}
          tabHref={tabHref}
        />
      }
    >
      {/* Every tab keeps the dispute's rail, as the claim and crash pages do. */}
      <DetailTabColumns
        className="pt-1"
        rail={
          <DisputeRail
            dispute={dispute}
            canWrite={canWrite}
            onEdit={editable ? () => setEditing(true) : null}
          />
        }
      >
        {activeTab === "activity" ? (
          <ReportingBoundary
            name="safety-dispute-activity"
            variant="compact"
            fallbackClassName="m-3"
          >
            <DisputeActivity dispute={dispute} canWrite={canWrite} />
          </ReportingBoundary>
        ) : activeTab === "documents" ? (
          <ReportingBoundary
            name="safety-dispute-documents"
            variant="compact"
            fallbackClassName="m-3"
          >
            <DisputeDocuments dispute={dispute} canWrite={canWrite} />
          </ReportingBoundary>
        ) : (
          <DisputeMain dispute={dispute} canWrite={canWrite} />
        )}
      </DetailTabColumns>

      {editable ? (
        <>
          <EditDisputeDialog dispute={dispute} open={editing} onOpenChange={setEditing} />
          <WithdrawDisputeDialog
            dispute={dispute}
            open={withdrawing}
            onOpenChange={setWithdrawing}
          />
        </>
      ) : null}
    </SafetyRecordFrame>
  );
}
