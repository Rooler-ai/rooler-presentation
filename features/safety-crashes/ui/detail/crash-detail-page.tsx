"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import {
  SafetyMainColumn,
  SafetyMainPanelSkeleton,
  SafetyMainRow,
  SafetyMainSection,
  SafetyRecordFrame,
  SafetyRecordRailSkeleton,
  SafetyRecordTabs,
  SafetyRecordTabsSkeleton,
  SafetyToneChip,
  downloadSafetyBlob,
  useSafetyRecordTab,
} from "@/entities/safety";
import { claimsDownloadIncidentFile } from "@/shared/api/generated/claims/claims";
import type { CrashDetail, PostAccidentTestRead } from "@/shared/api/generated/models";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { logger, sanitizeFromParam } from "@/shared/lib";
import { isNotFoundError } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ReportingBoundary,
  ScopedLink,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { DocumentSlotsGridCard } from "@/shared/ui/document-slots";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback, NotInSelectionFallback } from "@/shared/ui/error-boundary";
import { IconDownload01, IconEdit02, IconLock01, IconPlus } from "@/shared/ui/icons";

import { useAcknowledgePageParam } from "../../hooks/use-acknowledge-page-param";
import { useCrashPermissions } from "../../hooks/use-crash-permissions";
import { useCrashDetailQuery } from "../../hooks/use-crash-queries";
import { addMatterHref, crashHeadChips, crashPageTitle, isIncident } from "../../lib/crash-main";
import { CrashActivityFeed } from "./activity/crash-activity-feed";
import { CRASH_DETAIL_TABS } from "./crash-detail-tabs";
import { CRASH_MATCH_ANCHOR } from "../crashes-columns";
import { CrashHeldBox, CrashMatchCard } from "./crash-detail-sections";
import { CrashDocumentsExtras } from "./documents/crash-documents-extras";
import { CrashTasksExtras } from "./tasks/crash-tasks-extras";
import { EditCrashDialog } from "./edit-crash-dialog";
import { CrashDeadlines } from "./main/crash-deadlines";
import { CrashFileCard } from "./main/crash-file-card";
import { CrashLatestActivity } from "./main/crash-latest-activity";
import { CrashRail } from "./rail/crash-rail";
import { CrashLinkedRecords } from "./main/crash-linked-records";
import { CrashOverview, CrashOverviewSkeleton } from "./main/crash-overview";
import { CrashPreventability } from "./main/crash-preventability";
import { CrashTestPanel } from "./main/crash-test-panel";
import { RecordTestDialog } from "./record-test-dialog";

const TICKET_SECTION_ID = "crash-ticket";

/** The header's 36px outline buttons (Figma 6159:97016). */
const HEAD_BUTTON = "h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none";

/**
 * The crash page (`/safety/crashes/{uuid}`; Figma 6072:93415 Main; plan
 * docs/tasks/crash-detail-redesign.md): the Safety record frame — the 54px
 * header ("Crash · Oct 2, 2026 · Cookeville, TN", Edit), the Main · Crash file
 * · Activity · Tasks · Documents tab strip (`?tab=`, Main by default), then
 * the tab beside the crash's 412px rail, which every tab keeps. Crash file is
 * a link to the one crash file page (`…/file`, FRONTEND-321) — the file is not
 * drawn a second time in here; an old `?tab=file` link is sent there.
 * Opened from a DER page with `?acknowledge_page=`, it acknowledges once on
 * load.
 *
 * The host route cancels the shell padding; this renders edge to edge.
 */
export function CrashDetailPage({
  crashUuid,
  fileHref,
  tasksSlot,
  documentsSlot,
}: {
  crashUuid: string;
  /**
   * The crash file page (`/safety/crashes/{uuid}/file`, the incident file
   * view's route): the Crash file tab and the Linked records tile open it.
   * Omitted → no Crash file tab or tile.
   */
  fileHref?: string;
  /**
   * The Tasks tab (the task board's cards linked to the crash), injected from
   * the app layer, given the crash's company — a new card is made in it.
   * Omitted, or without `task:read` → no Tasks tab.
   */
  tasksSlot?: (companyUuid: string | null) => ReactNode;
  /**
   * The Documents tab — the file manager's crash folders as tiles
   * (`EntityDocumentTiles ownerType="carrier_crashes"`, BAC-497), injected from
   * the app layer. Omitted → no Documents tab.
   */
  documentsSlot?: ReactNode | ((deleteBlockedReason: string | null) => ReactNode);
}) {
  const { notice: acknowledgeNotice } = useAcknowledgePageParam(crashUuid);
  const { data: crash, isPending, isError, error, refetch } = useCrashDetailQuery(crashUuid);
  const [recording, setRecording] = useState<PostAccidentTestRead | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const canReadTasks = useCan(PERMISSIONS.TASK_READ);
  const visibleTabs = CRASH_DETAIL_TABS.filter(
    (tab) =>
      (tab.value !== "file" || Boolean(fileHref)) &&
      (tab.value !== "tasks" || (Boolean(tasksSlot) && canReadTasks)) &&
      (tab.value !== "documents" || Boolean(documentsSlot)),
  );
  // Crash file is a link out, never this page's tab: `?tab=file` isn't one of its values.
  const { activeTab, tabHref, goToTab } = useSafetyRecordTab(
    visibleTabs.filter((tab) => tab.value !== "file").map((tab) => tab.value),
    "main",
  );
  // The pill is shown only with `fileHref`.
  const pillHref = (tab: (typeof visibleTabs)[number]["value"]) =>
    tab === "file" ? (fileHref ?? "") : tabHref(tab);

  // An old link to the Crash file tab (`?tab=file`) opens the file page instead.
  const router = useScopedRouter();
  const searchParams = useSearchParams();
  const wantsFileTab = searchParams.get("tab") === "file";
  useEffect(() => {
    if (wantsFileTab && fileHref) router.replace(fileHref);
  }, [wantsFileTab, fileHref, router]);

  // Next action's Answer: the ticket box is on Main — go there first, then to it.
  const [ticketWanted, setTicketWanted] = useState(false);
  useEffect(() => {
    if (!ticketWanted || activeTab !== "main") return;
    document
      .getElementById(TICKET_SECTION_ID)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTicketWanted(false);
  }, [ticketWanted, activeTab]);
  const answerTicket = () => {
    goToTab("main");
    setTicketWanted(true);
  };

  // "Not matched" (the list, the register) links to `#crash-match`: the card is
  // drawn once the crash loads, so the browser's own jump misses it.
  const crashLoaded = Boolean(crash);
  useEffect(() => {
    if (!crashLoaded || activeTab !== "main") return;
    if (window.location.hash !== `#${CRASH_MATCH_ANCHOR}`) return;
    document
      .getElementById(CRASH_MATCH_ANCHOR)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [crashLoaded, activeTab]);

  // Opened from elsewhere with `?from=` → the back arrow returns there.
  const from = sanitizeFromParam(searchParams.get("from"));
  const backHref = from ?? "/safety/crashes";
  const title = crash ? crashPageTitle(crash) : "Crash";
  useBreadcrumbLabel(crashUuid, crash ? title : undefined);

  // A 404 under a company selection: the crash may belong to an unselected company.
  if (isError && isNotFoundError(error)) {
    return (
      <NotInSelectionFallback
        title="Crash not found in the selected companies"
        backHref="/safety/crashes"
        className="flex-1"
      />
    );
  }

  if (isError || isPending || !crash) {
    return (
      <SafetyRecordFrame
        title="Crash"
        backHref={backHref}
        // Edit's place, so the header doesn't jump when it arrives.
        actions={isError ? null : <Skeleton className="h-9 w-[70px] rounded-[10px]" />}
        tabs={isError ? null : <SafetyRecordTabsSkeleton count={visibleTabs.length} />}
      >
        {isError ? (
          <CompactErrorFallback
            message="Couldn’t load this crash."
            onRetry={() => void refetch()}
            className="m-4 h-16"
          />
        ) : (
          <>
            <DetailTabColumns
              className="pt-1"
              rail={<SafetyRecordRailSkeleton rows={[13, 2, 2, 3]} />}
            >
              {activeTab === "tasks" ? (
                // The task board's shape: the title over its columns.
                <div aria-busy className="flex flex-col gap-4 bg-surface p-4 xl:min-h-full">
                  <Skeleton className="h-6 w-16" />
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 3 }, (_, i) => (
                      <Skeleton key={i} className="h-40 rounded-2xl" />
                    ))}
                  </div>
                </div>
              ) : activeTab === "activity" ? (
                <Skeleton className="h-80 rounded-none xl:h-auto xl:min-h-full" />
              ) : activeTab === "documents" ? (
                <div aria-busy className="flex flex-col bg-surface xl:min-h-full">
                  <DocumentSlotsGridCard
                    title="Documents"
                    isLoading
                    slots={[]}
                    skeletonCount={5}
                    onOpen={() => undefined}
                    className="p-4"
                  />
                </div>
              ) : (
                // Main's shape: the overview, then its two rows of panels.
                <SafetyMainColumn busy>
                  <div className="flex flex-col gap-3 bg-surface p-3">
                    <CrashOverviewSkeleton />
                  </div>
                  <SafetyMainRow>
                    <SafetyMainPanelSkeleton
                      name="safety-crash-tests-skeleton"
                      title="Post-accident test"
                    />
                    <SafetyMainPanelSkeleton
                      name="safety-crash-deadlines-skeleton"
                      title="Deadlines"
                    />
                  </SafetyMainRow>
                  <SafetyMainRow>
                    <SafetyMainPanelSkeleton
                      name="safety-crash-preventability-skeleton"
                      title="Preventability"
                    />
                    <SafetyMainPanelSkeleton
                      name="safety-crash-links-skeleton"
                      title="Linked records"
                      tiles
                      grow
                    />
                  </SafetyMainRow>
                </SafetyMainColumn>
              )}
            </DetailTabColumns>
          </>
        )}
      </SafetyRecordFrame>
    );
  }

  return (
    <SafetyRecordFrame
      title={title}
      backHref={backHref}
      status={<CrashHeadChips crash={crash} />}
      actions={
        <CrashHeadActions crash={crash} fileHref={fileHref} onEdit={() => setEditOpen(true)} />
      }
      tabs={
        <SafetyRecordTabs
          label="Crash sections"
          tabs={visibleTabs}
          active={activeTab}
          tabHref={pillHref}
        />
      }
    >
      {/* Every tab keeps the crash's rail, as the frames draw it. */}
      <DetailTabColumns
        className="pt-1"
        rail={
          <CrashRail
            crash={crash}
            onEdit={() => setEditOpen(true)}
            onRecordTest={setRecording}
            onAnswerTicket={answerTicket}
          />
        }
      >
        {activeTab === "activity" ? (
          <ReportingBoundary name="safety-crash-activity" variant="compact" fallbackClassName="m-3">
            <CrashActivityFeed crashUuid={crashUuid} />
          </ReportingBoundary>
        ) : activeTab === "tasks" ? (
          <ReportingBoundary name="safety-crash-tasks" variant="compact" fallbackClassName="m-3">
            <CrashTasksExtras crash={crash} />
            {/* The crash's own company (BAC-494): a new card is made in it. */}
            {tasksSlot?.(crash.company.uuid)}
          </ReportingBoundary>
        ) : activeTab === "documents" ? (
          <ReportingBoundary
            name="safety-crash-documents"
            variant="compact"
            fallbackClassName="m-3"
          >
            <CrashDocumentsExtras crash={crash}>{documentsSlot}</CrashDocumentsExtras>
          </ReportingBoundary>
        ) : (
          <CrashMain
            crash={crash}
            fileHref={fileHref ?? null}
            activityHref={tabHref("activity")}
            acknowledgeNotice={acknowledgeNotice}
            onRecordTest={setRecording}
          />
        )}
      </DetailTabColumns>

      <RecordTestDialog
        crashUuid={crashUuid}
        test={recording}
        onOpenChange={(open) => {
          if (!open) setRecording(null);
        }}
      />
      <EditCrashDialog crash={crash} open={editOpen} onOpenChange={setEditOpen} />
    </SafetyRecordFrame>
  );
}

/**
 * The header's chips (FRONTEND-322 #2), beside the title: the severity
 * (killed, injuries, tow-away, hazmat), "Legal hold" while the crash's records
 * are held, and the preventability chip (none on an incident).
 */
function CrashHeadChips({ crash }: { crash: CrashDetail }) {
  const chips = crashHeadChips(crash);
  if (chips.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => (
        <SafetyToneChip
          key={chip.key}
          label={chip.label}
          tone={chip.tone}
          icon={chip.key === "hold" ? IconLock01 : undefined}
        />
      ))}
    </span>
  );
}

/**
 * The header's actions (Figma 6166:98364): Edit (`crash:update`), then the
 * crash file's own — Download the file (its ZIP, `claim:read`, once the crash
 * has a file) and Add a matter (`claim:create`: the file page, opened on Add
 * a matter).
 */
function CrashHeadActions({
  crash,
  fileHref,
  onEdit,
}: {
  crash: CrashDetail;
  fileHref: string | undefined;
  onEdit: () => void;
}) {
  const { canUpdate } = useCrashPermissions();
  const canReadFile = useCan(PERMISSIONS.CLAIM_READ);
  const canAddMatter = useCan(PERMISSIONS.CLAIM_CREATE);
  const [downloading, setDownloading] = useState(false);
  const fileUuid = crash.incident_file_uuid ?? null;

  const onDownload = async () => {
    if (!fileUuid) return;
    setDownloading(true);
    try {
      const fallback = crash.occurred_on
        ? `crash-file-${crash.occurred_on}.zip`
        : `crash-file-${crash.uuid}.zip`;
      const { filename } = await downloadSafetyBlob(
        (options) => claimsDownloadIncidentFile(fileUuid, options),
        fallback,
      );
      showSuccessToast(`Downloaded ${filename}`);
    } catch (error) {
      logger.captureException(error, { source: "safety-crashes.file-download" });
      showApiErrorToast(error, "Couldn't download the file.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      {canUpdate ? (
        <Button type="button" variant="outline" className={HEAD_BUTTON} onClick={onEdit}>
          <IconEdit02 className="size-4" aria-hidden />
          Edit
        </Button>
      ) : null}
      {canReadFile && fileUuid ? (
        <Button
          type="button"
          variant="outline"
          className={HEAD_BUTTON}
          disabled={downloading}
          onClick={() => void onDownload()}
        >
          <IconDownload01 className="size-4" aria-hidden />
          {downloading ? "Preparing…" : "Download the file"}
        </Button>
      ) : null}
      {canAddMatter && fileHref ? (
        <Button asChild variant="outline" className={HEAD_BUTTON}>
          <ScopedLink href={addMatterHref(fileHref)}>
            <IconPlus className="size-4" aria-hidden />
            Add a matter
          </ScopedLink>
        </Button>
      ) : null}
    </>
  );
}

/**
 * Main (Figma 6072:93415; FRONTEND-322): the DER notice while it applies; an
 * old crash's "Older than 3 years · not on the register"; "Needs a person"
 * while the driver isn't matched; the top panel (the fact strip and What
 * happened); Post-accident test | Deadlines; Preventability | Linked records;
 * Crash file | Latest activity; the legal hold. An incident (below FMCSA's
 * threshold) has no Preventability; an old crash (history) has no
 * post-accident test.
 */
function CrashMain({
  crash,
  fileHref,
  activityHref,
  acknowledgeNotice,
  onRecordTest,
}: {
  crash: CrashDetail;
  fileHref: string | null;
  activityHref: string;
  acknowledgeNotice: string | null;
  onRecordTest: (test: PostAccidentTestRead) => void;
}) {
  const incident = isIncident(crash);
  const history = crash.history === true;
  const notice = acknowledgeNotice ?? (history ? crash.source_line?.trim() || null : null);
  return (
    <SafetyMainColumn>
      {notice ? (
        <div className="bg-surface p-3">
          <p
            role="status"
            className="rounded-xl border border-line bg-surface-secondary px-4 py-3 text-[13px]/5 text-label-secondary"
          >
            {notice}
          </p>
        </div>
      ) : null}

      {crash.open_match_uuid ? (
        <SafetyMainSection label="Needs a person" name="safety-crash-match" id={CRASH_MATCH_ANCHOR}>
          <CrashMatchCard matchUuid={crash.open_match_uuid} matchReason={crash.match_reason} />
        </SafetyMainSection>
      ) : null}

      <SafetyMainSection label="Overview" name="safety-crash-overview">
        <CrashOverview crash={crash} />
      </SafetyMainSection>

      <SafetyMainRow>
        {history ? null : (
          <CrashTestPanel crash={crash} ticketId={TICKET_SECTION_ID} onRecord={onRecordTest} />
        )}
        <CrashDeadlines crash={crash} />
      </SafetyMainRow>

      <SafetyMainRow>
        {incident ? null : <CrashPreventability crash={crash} />}
        <CrashLinkedRecords crash={crash} fileHref={fileHref} />
      </SafetyMainRow>

      <SafetyMainRow>
        {fileHref ? <CrashFileCard crashUuid={crash.uuid} fileHref={fileHref} /> : null}
        <CrashLatestActivity crashUuid={crash.uuid} activityHref={activityHref} />
      </SafetyMainRow>

      {crash.held ? (
        // The last panel runs to the column's foot, as the record pages' do.
        <div className="flex flex-1 flex-col bg-surface p-3">
          <ReportingBoundary name="safety-crash-held" variant="compact">
            <CrashHeldBox held={crash.held} />
          </ReportingBoundary>
        </div>
      ) : null}
    </SafetyMainColumn>
  );
}
