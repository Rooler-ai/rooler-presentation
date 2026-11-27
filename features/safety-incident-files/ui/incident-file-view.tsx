"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType } from "react";

import {
  FaultDecisionCard,
  SafetyLocationCard,
  SafetyMainColumn,
  SafetyMainPanel,
  SafetyMainPanelSkeleton,
  SafetyMainRow,
  SafetyMainSection,
  SafetyPill,
  SafetyRecordFrame,
  SafetyRecordRail,
  SafetyRecordRailCard,
  SafetyRecordRailSkeleton,
  SafetyRecordTabs,
  SafetyRecordTabsSkeleton,
  SafetySummaryCard,
  SafetySummaryCardSkeleton,
  safetyPanelButtonClass,
  useSafetyRecordTab,
  type SafetyRecordTab,
} from "@/entities/safety";
import type { IncidentFileRead } from "@/shared/api/generated/models";
import { useBreadcrumbLabel, useGeocodedAddress } from "@/shared/hooks";
import { sanitizeFromParam } from "@/shared/lib";
import { getErrorMessage, isNotFoundError } from "@/shared/lib/errors";
import { PERMISSIONS, useCan, usePermissions } from "@/shared/rbac";
import { DetailSideCard, ScopedLink } from "@/shared/ui";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { Button } from "@/shared/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/ui/components/empty";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { NotInSelectionFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import {
  IconDownload01,
  IconFolder,
  IconPieChart01,
  IconPlus,
  IconSignal01,
} from "@/shared/ui/icons";
import { showApiErrorToast, showSuccessToast, showWarningToast } from "@/shared/ui/toast-helpers";

import { useDownloadFileMutation } from "../hooks/use-incident-file-mutations";
import { useIncidentFileQuery, type IncidentFileSource } from "../hooks/use-incident-file-query";
import {
  cardValueText,
  fileIntroText,
  fileKindLabel,
  fileSummaryCards,
  formatShortDate,
  packageDownloadToast,
  summaryCardFormat,
  summaryCardTone,
} from "../lib/incident-file-display";
import { AddMatterDialog, type TemplateEditorSlot } from "./add-matter-dialog";
import { ChecksCard } from "./checks-activity-cards";
import { DriverShareCard } from "./driver-share-card";
import { LegalHoldCard } from "./legal-hold-card";
import { MattersList } from "./matters-card";
import { IncidentFileActivityPanel } from "./activity/incident-file-activity-panel";
import { DeleteIncidentFileButton } from "./header/delete-incident-file-button";
import { EditIncidentFileButton } from "./header/edit-incident-file-button";
import { RecordsCard } from "./records-card";
import { StakeholdersCard } from "./stakeholders-card";

/** The file page's tabs (FRONTEND-321), Main first and the default (`?tab=`). */
/** `?add_matter=[kind]` opens Add a matter on arrival (the crash page links here with it). */
export const ADD_MATTER_PARAM = "add_matter";

const FILE_TABS = [
  { value: "main", label: "Main", icon: IconPieChart01 },
  { value: "records", label: "Records", icon: IconFolder },
  { value: "activity", label: "Activity", icon: IconSignal01 },
] as const satisfies readonly SafetyRecordTab<string>[];

type FileTab = (typeof FILE_TABS)[number]["value"];
const FILE_TAB_VALUES = FILE_TABS.map((tab) => tab.value);

/** The header's 36px outline buttons, as the crash and claim headers draw them. */
const HEAD_BUTTON = "h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none";

/**
 * The crash's own pieces on a crash file's page — Crash info and Location in
 * the rail, Edit in the header (the crash page's). Slots from the app layer:
 * they live in `safety-crashes`, which a feature can't import.
 */
export interface IncidentFileCrashParts {
  /** Crash info and Location rail cards (each a `SafetyRecordRailCard`). */
  rail: ComponentType<{ crashUuid: string }>;
  /** The header's Edit (edits the crash). */
  edit?: ComponentType<{ crashUuid: string }>;
}

export interface IncidentFileViewProps {
  /** The file by its uuid, or the crash's file. */
  source: IncidentFileSource;
  /** Where the back arrow goes when the URL has no `?from=`: the crash, or the files list. */
  crumb: { label: string; href: string };
  /**
   * "Edit the template" beside the picked kind in "Add a matter". A slot: the
   * editor is the `claim-workflow-templates` widget, which a feature can't import.
   */
  templateEditor?: TemplateEditorSlot;
  /** A crash file's Crash info, Location and Edit — shown to `inspection:read`. */
  crashParts?: IncidentFileCrashParts;
}

/**
 * The incident file page (crash, injury, cargo or other file; handoff 08,
 * FRONTEND-321) — the one page every link opens (`/safety/crashes/{uuid}/file`
 * and `/safety/incident-files/{uuid}`), laid out like the claim page: the
 * Safety record frame (the file number, kind, status and incident chips,
 * Edit, Download the file) with Main · Records · Activity on `?tab=`, beside
 * the file's rail (the crash's info and location, the legal hold, the people
 * involved, why one file per crash). A record page — the route cancels the
 * shell padding around it.
 */
export function IncidentFileView({
  source,
  crumb,
  templateEditor,
  crashParts,
}: IncidentFileViewProps) {
  const query = useIncidentFileQuery(source);
  const { activeTab, tabHref } = useSafetyRecordTab(FILE_TAB_VALUES, "main");
  // Opened from elsewhere with `?from=` → the back arrow returns there.
  const backHref = sanitizeFromParam(useSearchParams().get("from")) ?? crumb.href;

  if (query.isError && isNotFoundError(query.error)) {
    return (
      <NotInSelectionFallback
        title="File not found in the selected companies"
        backHref={crumb.href}
        className="flex-1"
      />
    );
  }
  // Loading and failure keep the header and its back arrow — no dead ends.
  if (query.isPending) {
    return (
      <SafetyRecordFrame
        title="Incident file"
        backHref={backHref}
        tabs={<SafetyRecordTabsSkeleton count={FILE_TABS.length} />}
      >
        <DetailTabColumns className="pt-1" rail={<SafetyRecordRailSkeleton rows={[6, 4, 3]} />}>
          {activeTab === "main" ? (
            <MainTabSkeleton />
          ) : (
            <Skeleton className="h-80 rounded-none xl:h-auto xl:min-h-full" />
          )}
        </DetailTabColumns>
      </SafetyRecordFrame>
    );
  }
  if (query.isError) {
    return (
      <SafetyRecordFrame title="Incident file" backHref={backHref}>
        <div className="flex flex-1 flex-col pt-1">
          <div className="flex flex-1 flex-col bg-surface p-3">
            <Empty className="border border-line bg-surface-card">
              <EmptyHeader>
                <EmptyTitle>Couldn’t open the file</EmptyTitle>
                <EmptyDescription>{getErrorMessage(query.error)}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        </div>
      </SafetyRecordFrame>
    );
  }
  return (
    <FileBody
      file={query.data}
      backHref={backHref}
      activeTab={activeTab}
      tabHref={tabHref}
      templateEditor={templateEditor}
      crashParts={crashParts}
      source={source}
    />
  );
}

function FileBody({
  file,
  backHref,
  activeTab,
  tabHref,
  templateEditor,
  crashParts,
  source,
}: {
  file: IncidentFileRead;
  backHref: string;
  activeTab: FileTab;
  tabHref: (tab: FileTab) => string;
  templateEditor?: TemplateEditorSlot;
  crashParts?: IncidentFileCrashParts;
  source: IncidentFileSource;
}) {
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  const canCreate = useCan(PERMISSIONS.CLAIM_CREATE);
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const canRelease = useCan(PERMISSIONS.LEGAL_HOLD_RELEASE);
  const canReadCrash = useCan(PERMISSIONS.INSPECTION_READ);
  const [adding, setAdding] = useState(false);
  // "Add a recovery claim" opens Add a matter on physical damage; the Matters
  // panel's button opens it with nothing picked.
  const [presetKind, setPresetKind] = useState<string | null>(null);
  const openAddMatter = (kind: string | null = null) => {
    setPresetKind(kind);
    setAdding(true);
  };

  // Arriving with `?add_matter=` (the crash page's "Add a matter" / "Open a
  // claim") opens the dialog once: a template kind preselects it, anything
  // else (empty, "claim") opens with nothing picked. The param is then dropped
  // from the URL so a reload or Back doesn't reopen it.
  const addMatterParam = useSearchParams().get(ADD_MATTER_PARAM);
  const addMatterHandled = useRef(false);
  const permissionsLoaded = usePermissions() !== undefined;
  useEffect(() => {
    // Wait for the permission set: `canCreate` reads false until it arrives.
    if (addMatterHandled.current || addMatterParam === null || !permissionsLoaded) return;
    addMatterHandled.current = true;
    if (canCreate) {
      setPresetKind(addMatterParam.trim() || null);
      setAdding(true);
    }
    const url = new URL(window.location.href);
    url.searchParams.delete(ADD_MATTER_PARAM);
    window.history.replaceState(window.history.state, "", url);
  }, [addMatterParam, canCreate, permissionsLoaded]);

  // The server names the ZIP ("IN-000011 2026-10-03.zip"); this is only for a
  // response whose Content-Disposition can't be read.
  const fallbackName = file.file_number
    ? `${file.file_number}.zip`
    : file.kind === "crash" && file.crash?.occurred_on
      ? `crash-file-${file.crash.occurred_on}.zip`
      : `incident-file-${file.uuid}.zip`;
  const download = useDownloadFileMutation(file.uuid, fallbackName);

  const onDownload = () =>
    download.mutate(undefined, {
      onSuccess: ({ filename, recordsPacked, recordsSkipped, medicalWithheld }) => {
        const toast = packageDownloadToast(
          { recordsSkipped, medicalWithheld },
          recordsPacked === null
            ? `Downloaded ${filename}`
            : `Downloaded ${filename}: ${file.matters.length} matters, ${recordsPacked} records and the activity log`,
        );
        if (toast.tone === "warning") showWarningToast(toast.text);
        else showSuccessToast(toast.text);
      },
      onError: (error) => showApiErrorToast(error, "Couldn't download the file."),
    });

  const crashUuid = file.crash?.uuid ?? null;
  // The crash's own cards and Edit need the crash (`inspection:read`).
  const crashSlots = crashUuid && canReadCrash ? crashParts : undefined;
  const CrashRail = crashSlots?.rail;
  const CrashEdit = crashSlots?.edit;
  const crashDay = formatShortDate(file.crash?.occurred_on ?? null);

  // The crumbs name the route's uuid: the file by its number, or the crash.
  const crashCrumb = crashDay ? `Crash · ${crashDay}` : "Crash";
  useBreadcrumbLabel(
    "fileUuid" in source ? source.fileUuid : source.crashUuid,
    "fileUuid" in source ? file.file_number || file.title : crashCrumb,
  );

  const statusSlot = (
    <span className="flex flex-wrap items-center gap-2">
      {file.file_number ? (
        <span className="text-sm/5 font-medium text-label-secondary">{file.file_number}</span>
      ) : null}
      <SafetyPill size="lg" tone="neutral">
        {fileKindLabel(file.kind)}
      </SafetyPill>
      <SafetyPill size="lg" tone={file.status === "open" ? "attention" : "neutral"} dot>
        {file.status === "open" ? "Open" : "Closed"}
      </SafetyPill>
      {crashUuid && canReadCrash ? (
        // The incident chip: the crash this file is about, on its own page.
        <ScopedLink
          href={`/safety/crashes/${crashUuid}`}
          className="inline-flex h-7 items-center rounded-full border border-line px-2.5 text-xs/4 font-medium text-primary hover:bg-surface-secondary"
        >
          {crashDay ? `Crash · ${crashDay}` : "Crash"}
        </ScopedLink>
      ) : null}
    </span>
  );

  const actions = (
    <>
      {CrashEdit && crashUuid ? <CrashEdit crashUuid={crashUuid} /> : null}
      <EditIncidentFileButton file={file} />
      <DeleteIncidentFileButton file={file} />
      {canRead ? (
        <Button
          type="button"
          variant="outline"
          className={HEAD_BUTTON}
          onClick={onDownload}
          disabled={download.isPending}
        >
          <IconDownload01 className="size-4" aria-hidden />
          {download.isPending ? "Preparing…" : "Download the file"}
        </Button>
      ) : null}
    </>
  );

  const tabs = FILE_TABS.map((tab) =>
    tab.value === "records"
      ? { ...tab, count: file.records.length }
      : tab.value === "activity"
        ? { ...tab, count: file.activity.length }
        : tab,
  );

  // "Why one file per crash" explains crash files only.
  const isCrashFile = file.kind === "crash";

  const rail = (
    <SafetyRecordRail>
      {CrashRail && crashUuid ? (
        <CrashRail crashUuid={crashUuid} />
      ) : file.place?.trim() ? (
        <SafetyRecordRailCard name="incident-file-location">
          <FileLocation place={file.place.trim()} occurredAt={file.occurred_at ?? null} />
        </SafetyRecordRailCard>
      ) : null}
      <SafetyRecordRailCard name="incident-file-legal-hold">
        <LegalHoldCard
          fileUuid={file.uuid}
          hold={file.legal_hold}
          canStart={canUpdate}
          canRelease={canRelease}
        />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="incident-file-stakeholders" grow={!isCrashFile}>
        <StakeholdersCard
          fileUuid={file.uuid}
          parties={file.parties}
          matters={file.matters}
          canUpdate={canUpdate}
          hold={file.legal_hold}
        />
      </SafetyRecordRailCard>
      {isCrashFile ? (
        <SafetyRecordRailCard name="incident-file-why" grow>
          <DetailSideCard
            title="Why one file per crash"
            divider={false}
            contentClassName="gap-2 text-sm/5 font-medium text-label-secondary"
          >
            <p>
              One crash can bring an injury claim, your own repair, a cargo claim, a driver injury,
              a ticket and a DataQs review. Each runs on its own clock and with its own people, but
              they share the same video, the same police report and the same hold.
            </p>
            <p>
              The file keeps one copy of each record, so the police report uploaded here reaches the
              crash, the review and both claims at once.
            </p>
          </DetailSideCard>
        </SafetyRecordRailCard>
      ) : null}
    </SafetyRecordRail>
  );

  return (
    <SafetyRecordFrame
      title={file.title}
      backHref={backHref}
      status={statusSlot}
      actions={actions}
      tabs={
        <SafetyRecordTabs label="File sections" tabs={tabs} active={activeTab} tabHref={tabHref} />
      }
    >
      <DetailTabColumns className="pt-1" rail={rail}>
        {activeTab === "records" ? (
          <div className="flex flex-col xl:min-h-full">
            <ReportingBoundary name="incident-file-records" variant="compact">
              <RecordsCard
                fileUuid={file.uuid}
                crashUuid={crashUuid}
                records={file.records}
                matters={file.matters}
                canUpdate={canUpdate}
              />
            </ReportingBoundary>
          </div>
        ) : activeTab === "activity" ? (
          <div className="flex flex-col xl:min-h-full">
            <ReportingBoundary name="incident-file-activity" variant="compact">
              <IncidentFileActivityPanel file={file} canUpdate={Boolean(file.can_edit)} />
            </ReportingBoundary>
          </div>
        ) : (
          <FileMainTab
            file={file}
            canRead={canRead}
            canCreate={canCreate}
            canUpdate={canUpdate}
            onAddMatter={openAddMatter}
          />
        )}
      </DetailTabColumns>
      {canCreate ? (
        <AddMatterDialog
          fileUuid={file.uuid}
          open={adding}
          onOpenChange={setAdding}
          initialKind={presetKind}
          templateEditor={templateEditor}
        />
      ) : null}
    </SafetyRecordFrame>
  );
}

/**
 * Main (FRONTEND-321, after the claim's Main tab): the overview panel — the
 * file's line, its sentence by kind with the owner, the medical note and the
 * summary cards for its kind (`card_list`) — then Matters across, Our fault
 * decision | What Rooler checked side by side (checks alone across when the
 * file asks for no decision), and the driver's share across at the foot.
 */
function FileMainTab({
  file,
  canRead,
  canCreate,
  canUpdate,
  onAddMatter,
}: {
  file: IncidentFileRead;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  onAddMatter: (kind?: string | null) => void;
}) {
  const faultAsked = Boolean(file.fault?.asked);

  return (
    <SafetyMainColumn>
      <SafetyMainSection label="Overview" name="incident-file-overview">
        <div className="flex min-w-0 flex-col gap-1">
          {file.line ? <p className="text-sm/5 font-medium text-label">{file.line}</p> : null}
          <p className="text-[13px]/5 text-label-secondary">
            {fileIntroText(file)}
            {file.owner?.label ? ` Owner ${file.owner.label}.` : ""}
          </p>
        </div>
        {file.medical_hidden ? (
          <p className="rounded-[10px] bg-surface-secondary px-3 py-2.5 text-[13px]/5 text-label">
            Some medical records, providers and notes are left out of this file for you. Only the
            file owner, the owner of a driver injury claim and people allowed to see medical details
            see them.
          </p>
        ) : null}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2">
          {fileSummaryCards(file).map((card) => (
            <SafetySummaryCard
              key={card.key}
              size="lg"
              label={card.title}
              value={cardValueText(card, summaryCardFormat(card.key))}
              sub={card.sub}
              tone={summaryCardTone(card)}
            />
          ))}
        </div>
      </SafetyMainSection>

      <SafetyMainPanel
        name="incident-file-matters"
        title={`Matters · ${file.matters.length}`}
        // Across the column, sized to its list (a lone panel, not half a row).
        className="@4xl:flex-none"
        chip={
          canCreate ? (
            <Button
              type="button"
              variant="outline"
              className={safetyPanelButtonClass}
              aria-haspopup="dialog"
              onClick={() => onAddMatter()}
            >
              <IconPlus aria-hidden />
              Add a matter
            </Button>
          ) : null
        }
      >
        <MattersList
          matters={file.matters}
          checks={file.checks}
          canReadClaims={canRead}
          canUpdate={canUpdate}
        />
      </SafetyMainPanel>

      <SafetyMainRow>
        {faultAsked ? (
          <FaultDecisionCard
            fileUuid={file.uuid}
            fault={file.fault}
            recoveryAction={
              canCreate ? (
                <Button
                  type="button"
                  variant="outline"
                  className={safetyPanelButtonClass}
                  onClick={() => onAddMatter("physical_damage")}
                >
                  <IconPlus aria-hidden />
                  Add a recovery claim
                </Button>
              ) : null
            }
          />
        ) : null}
        <ChecksCard checks={file.checks} />
      </SafetyMainRow>

      <ReportingBoundary name="incident-file-driver-share" variant="compact">
        <DriverShareCard fileUuid={file.uuid} />
      </ReportingBoundary>
    </SafetyMainColumn>
  );
}

/**
 * Location for a file without the crash's card (an injury, cargo or other
 * file, or a crash file for someone who can't read crashes): the file's place
 * geocoded onto the map, the incident day under it, and Copy.
 */
function FileLocation({ place, occurredAt }: { place: string; occurredAt: string | null }) {
  const { point, isResolving } = useGeocodedAddress(place);
  return (
    <SafetyLocationCard
      latitude={point?.lat}
      longitude={point?.lng}
      resolving={isResolving}
      line={place}
      sub={formatShortDate(occurredAt) ?? undefined}
      copyText={place}
    />
  );
}

/** Main while the file loads: the overview's cards, Matters, and the row of two. */
function MainTabSkeleton() {
  return (
    <SafetyMainColumn busy>
      <div className="flex flex-col gap-3 bg-surface p-3">
        <Skeleton className="h-4 w-2/3" />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <SafetySummaryCardSkeleton key={i} size="lg" />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3 bg-surface p-3">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
      <SafetyMainRow>
        <SafetyMainPanelSkeleton name="incident-file-fault-skeleton" title="Our fault decision" />
        <SafetyMainPanelSkeleton name="incident-file-checks-skeleton" title="What Rooler checked" />
      </SafetyMainRow>
    </SafetyMainColumn>
  );
}
