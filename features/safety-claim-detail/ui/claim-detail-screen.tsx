"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  SafetyRecordFrame,
  SafetyRecordRail,
  SafetyRecordRailCard,
  SafetyRecordRailSkeleton,
  SafetyRecordTabs,
  SafetyRecordTabsSkeleton,
  SafetyToneChip,
  useSafetyRecordTab,
} from "@/entities/safety";
import type { ClaimStageRead, ClaimTaskRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailTabColumns } from "@/shared/ui/activity-feed";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  NotInSelectionFallback,
  ReportingBoundary,
  SegmentErrorFallback,
} from "@/shared/ui/error-boundary";

import { useClaimDetailQuery, useClaimTasksQuery } from "../hooks/use-claim-detail-queries";
import { useClaimOverviewQuery } from "../hooks/use-claim-main-queries";
import type { RecoveryTaskAction } from "../lib/claim-tasks";
import { isClaimClosed } from "../lib/claim-labels";
import {
  buildStageBar,
  canMoveClaimHere,
  CLOSED_STAGE_KEY,
  stageMoves,
  toStageState,
  type StageMove,
} from "../lib/stage-bar";
import { httpStatusOf } from "../lib/write-errors";
import { ClaimActivitySection } from "./activity/claim-activity-section";
import { ClaimHeadActions, ClaimStatusChips, CloseClaimDialog, ReopenDialog } from "./claim-head";
import { CLAIM_DETAIL_TABS } from "./claim-detail-tabs";
import { CargoRulesCard } from "./sidebar/cargo-cards";
import { DetailsCard, type DetailsDialogFocus } from "./sidebar/details-cards";
import { InsuranceCard } from "./sidebar/insurance-card";
import { ClaimPageActionsContext, type ClaimPageActions } from "./claim-page-actions";
import { ClaimMedicalRailCard } from "./sidebar/medical-card";
import { RecoveryDemandCard, type RecoveryDemandAction } from "./sidebar/recovery-demand-card";
import { StakeholdersCard, type AddPersonRequest } from "./sidebar/stakeholders-card";
import { ClaimStageStepper } from "./claim-stage-stepper";
import { ClaimMainTab } from "./main/claim-main-tab";
import { ClaimMainTabSkeleton } from "./main/claim-main-tab-skeleton";
import { EditStagesDialog, MoveStageDialog } from "./stage-dialogs";
import { ClaimTasksBoard, type ClaimTaskDialogState } from "./tasks/claim-tasks-board";

/* One empty array, so the board's memo doesn't see a new one every render. */
const NO_TASKS: ClaimTaskRead[] = [];

export interface ClaimDetailScreenProps {
  claimUuid: string;
  /** Where the header's back arrow goes: the `?from=` list URL, else the Claims list. */
  backHref: string;
  /** The claim's Documents tab (folder tiles), injected by the route (no feature → feature import). */
  filesSlot?: ReactNode;
}

/**
 * One claim end to end (Figma 5832:88392, plan docs/tasks/claim-detail-redesign.md):
 * the header (back + claim number + status + Close claim), the stage stepper, the
 * Main · Activity · Tasks · Documents tab strip (Main by default), then the active tab beside the
 * claim's rail.
 */
export function ClaimDetailScreen({ claimUuid, backHref, filesSlot }: ClaimDetailScreenProps) {
  const detail = useClaimDetailQuery(claimUuid);
  const tasks = useClaimTasksQuery(claimUuid, detail.isSuccess);
  const overview = useClaimOverviewQuery(claimUuid);
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const canReadFiles = useCan(PERMISSIONS.FILE_READ);
  const claim = detail.data;

  const [viewedKey, setViewedKey] = useState<string | null>(null);
  const [taskDialog, setTaskDialog] = useState<ClaimTaskDialogState>({ uuid: null, form: null });
  const [closeOpen, setCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [editStagesOpen, setEditStagesOpen] = useState(false);
  // The Details dialog; "units" opens it at Drivers & equipment (Main's "Link …").
  const [details, setDetails] = useState<{ open: boolean; focus: DetailsDialogFocus }>({
    open: false,
    focus: null,
  });
  // Another panel's "Add a person" (the Add activity dialog): bumped once that
  // dialog has faded out, so the two dialogs don't fight over focus.
  const [addPersonRequest, setAddPersonRequest] = useState<AddPersonRequest>({ n: 0 });
  const addPersonTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(addPersonTimer.current), []);
  const pageActions = useMemo<ClaimPageActions>(
    () => ({
      requestAddPerson: (role?: string) => {
        window.clearTimeout(addPersonTimer.current);
        addPersonTimer.current = window.setTimeout(
          () => setAddPersonRequest((r) => ({ n: r.n + 1, role })),
          250,
        );
      },
    }),
    [],
  );
  // The Recovery demand card's dialog another panel asked for (a task, the close dialog).
  const [recoveryAction, setRecoveryAction] = useState<RecoveryDemandAction | null>(null);
  // The stage "Move to …?" asks about; it stays put while the dialog fades out.
  const [move, setMove] = useState<{ open: boolean; stage: ClaimStageRead | null }>({
    open: false,
    stage: null,
  });

  const stageItems = useMemo(
    () => (claim ? buildStageBar(claim.stages ?? [], claim.closed_at) : []),
    [claim],
  );

  const visibleTabs = CLAIM_DETAIL_TABS.filter(
    (tab) => tab.value !== "documents" || (filesSlot && canReadFiles),
  );
  const { activeTab, tabHref, goToTab } = useSafetyRecordTab(
    visibleTabs.map((tab) => tab.value),
    "main",
  );

  if (detail.isLoading) {
    return (
      <SafetyRecordFrame
        backHref={backHref}
        title="Claim"
        // Close claim's place, so the header doesn't jump when it arrives.
        actions={canUpdate ? <Skeleton className="h-9 w-[158px] rounded-xl" /> : null}
        tabs={
          <>
            <StepperSkeleton />
            <SafetyRecordTabsSkeleton count={visibleTabs.length} />
          </>
        }
      >
        <DetailTabColumns className="pt-1" rail={<SafetyRecordRailSkeleton rows={[6, 5, 2, 2]} />}>
          {activeTab === "main" ? (
            <ClaimMainTabSkeleton />
          ) : (
            <Skeleton className="h-80 rounded-none xl:h-auto xl:min-h-full" />
          )}
        </DetailTabColumns>
      </SafetyRecordFrame>
    );
  }

  if (!claim) {
    // A 404 under a company selection: the claim may belong to a company that isn't selected.
    const notFound = httpStatusOf(detail.error) === 404;
    return (
      <SafetyRecordFrame backHref={backHref} title="Claim">
        <div className="flex-1 bg-surface p-4">
          {notFound ? (
            <NotInSelectionFallback
              title="Claim not found in the selected companies"
              backHref={backHref}
            />
          ) : (
            <SegmentErrorFallback
              title="Couldn’t load the claim"
              onReset={() => void detail.refetch()}
            />
          )}
        </div>
      </SafetyRecordFrame>
    );
  }

  const closed = isClaimClosed(claim);
  const current = stageItems.find((item) => item.state === "current") ?? null;
  const closedItem = stageItems[stageItems.length - 1]!;
  const defaultKey = current?.key ?? CLOSED_STAGE_KEY;
  const viewed = stageItems.find((item) => item.key === (viewedKey ?? defaultKey)) ?? closedItem;
  const lastUsable = [...(claim.stages ?? [])]
    .sort((a, b) => b.position - a.position)
    .find((s) => {
      const state = toStageState(s);
      return state !== "skipped" && state !== "not_applicable";
    });
  // "Note the settlement outcome": wherever the template put it (often a later
  // stage than the current one), the current stage's first.
  const outcomeTasks = (tasks.data ?? []).filter((t) => t.kind === "outcome");
  const outcomeTask =
    outcomeTasks.find((t) => current !== null && t.stage_uuid === current.key) ?? outcomeTasks[0];

  const moves = stageMoves(claim.stages ?? [], closed);
  const startMove = (next: NonNullable<StageMove>) => {
    if (next.kind === "close") setCloseOpen(true);
    else if (next.kind === "reopen") setReopenOpen(true);
    else setMove({ open: true, stage: next.stage });
  };

  // The close dialog's "Note the outcome": the Tasks tab on the outcome task's
  // stage, with that task's dialog open on its form.
  const noteOutcome = () => {
    setCloseOpen(false);
    const stageKey = outcomeTask?.stage_uuid ?? null;
    setViewedKey(stageKey && stageKey !== defaultKey ? stageKey : null);
    if (outcomeTask) setTaskDialog({ uuid: outcomeTask.uuid, form: outcomeTask.uuid });
    goToTab("tasks");
  };

  // The close dialog's "Open Main" (driver injury): the OSHA, duty and medical items live there.
  const openMain = () => {
    setCloseOpen(false);
    goToTab("main");
  };

  const recovering = claim.direction === "recovery";
  // The close dialog's "Record their answer" (FRONTEND-320 #17): money received or a denial.
  const recordRecoveryAnswer = recovering
    ? () => {
        setCloseOpen(false);
        setRecoveryAction("answer");
      }
    : undefined;
  // A Recovery stage task opens its action in the card (#16).
  const openRecovery = recovering
    ? (action: RecoveryTaskAction) =>
        setRecoveryAction(action === "loss_of_use" ? "add_loss_of_use" : action)
    : undefined;

  // The backend flags a claim nobody outside has heard from (BAC-475): its words beside the title.
  const contactOverdue = !closed && (claim.contact_overdue_days ?? 0) > 0;

  return (
    <ClaimPageActionsContext.Provider value={pageActions}>
      <SafetyRecordFrame
        backHref={backHref}
        title={claim.claim_id ?? "Claim"}
        status={
          <span className="flex items-center gap-2">
            <ClaimStatusChips claim={claim} />
            {contactOverdue ? (
              // Not on a phone: beside the button it would squeeze the title out; the
              // Deadlines row carries the same alert there.
              <span className="hidden sm:block">
                <SafetyToneChip
                  label={claim.contact_chip ?? `No contact in ${claim.contact_overdue_days} days`}
                  tone="danger"
                />
              </span>
            ) : null}
          </span>
        }
        actions={
          <ClaimHeadActions
            claim={claim}
            onResolve={() => setCloseOpen(true)}
            onReopen={() => setReopenOpen(true)}
          />
        }
        // The frame (5928:96245): the stage stepper between the title row and the tabs, all one white block.
        tabs={
          <>
            <ClaimStageStepper
              items={stageItems}
              back={moves.back}
              forward={moves.forward}
              canMove={canUpdate}
              // The stage's tasks live on the Tasks tab.
              onSelect={(key) => {
                setViewedKey(key === defaultKey ? null : key);
                goToTab("tasks");
              }}
              onMove={startMove}
              onEditStages={closed ? undefined : () => setEditStagesOpen(true)}
            />
            <SafetyRecordTabs
              label="Claim sections"
              tabs={visibleTabs}
              active={activeTab}
              tabHref={tabHref}
            />
          </>
        }
      >
        <DetailTabColumns
          className="pt-1"
          rail={
            <SafetyRecordRail>
              {/* One boundary per card: a failed card leaves the rest of the rail up.
                The money lives in the Main tab's cards, not here. The kind-specific
                cards render nothing on a claim they don't apply to. */}
              <SafetyRecordRailCard name="claim-details">
                <DetailsCard
                  claim={claim}
                  editOpen={details.open}
                  editFocus={details.focus}
                  onEditOpenChange={(open) =>
                    setDetails((state) => (open ? { open, focus: null } : { ...state, open }))
                  }
                />
              </SafetyRecordRailCard>
              {recovering ? (
                <SafetyRecordRailCard name="claim-recovery-demand">
                  <RecoveryDemandCard
                    claim={claim}
                    action={recoveryAction}
                    onActionChange={setRecoveryAction}
                  />
                </SafetyRecordRailCard>
              ) : null}
              {claim.cargo_rules ? (
                <SafetyRecordRailCard name="claim-cargo-rules">
                  <CargoRulesCard claim={claim} />
                </SafetyRecordRailCard>
              ) : null}
              {overview.data ? (
                <ClaimMedicalRailCard claim={claim} injury={overview.data.injury} />
              ) : null}
              <SafetyRecordRailCard name="claim-insurance">
                <InsuranceCard claim={claim} />
              </SafetyRecordRailCard>
              <SafetyRecordRailCard name="claim-stakeholders" grow>
                <StakeholdersCard claim={claim} addPersonRequest={addPersonRequest} />
              </SafetyRecordRailCard>
            </SafetyRecordRail>
          }
        >
          {activeTab === "main" ? (
            <ReportingBoundary name="claim-main" variant="compact" fallbackClassName="m-3">
              <ClaimMainTab
                claim={claim}
                tasks={tasks.data ?? NO_TASKS}
                tasksPending={tasks.isPending}
                tasksError={tasks.isError}
                onOpenTasks={() => {
                  setViewedKey(null);
                  goToTab("tasks");
                }}
                onLinkUnits={
                  canUpdate ? () => setDetails({ open: true, focus: "units" }) : undefined
                }
              />
            </ReportingBoundary>
          ) : activeTab === "activity" ? (
            <ReportingBoundary name="claim-activity" variant="compact" fallbackClassName="m-3">
              <ClaimActivitySection claim={claim} />
            </ReportingBoundary>
          ) : activeTab === "tasks" ? (
            <ReportingBoundary name="claim-tasks" variant="compact" fallbackClassName="m-3">
              <ClaimTasksBoard
                claim={claim}
                tasks={tasks.data ?? NO_TASKS}
                isPending={tasks.isPending}
                isError={tasks.isError}
                onRetry={() => void tasks.refetch()}
                viewed={viewed}
                current={current}
                lastUsableName={lastUsable?.name ?? null}
                onBackToCurrent={() => setViewedKey(null)}
                // Never backwards: only a not-started stage after the current one.
                onMoveHere={() => {
                  if (canMoveClaimHere(viewed, current, closed))
                    setMove({ open: true, stage: viewed.stage });
                }}
                dialog={taskDialog}
                setDialog={setTaskDialog}
                onOpenRecovery={openRecovery}
              />
            </ReportingBoundary>
          ) : (
            <div className="flex flex-col bg-surface xl:min-h-full">
              <ReportingBoundary name="claim-files" variant="compact" fallbackClassName="m-3">
                {filesSlot}
              </ReportingBoundary>
            </div>
          )}
        </DetailTabColumns>

        <MoveStageDialog
          claimUuid={claim.uuid}
          stages={claim.stages ?? []}
          target={move.stage}
          open={move.open}
          onOpenChange={(open) => setMove((state) => ({ ...state, open }))}
          onMoved={() => setViewedKey(null)}
        />
        <CloseClaimDialog
          claim={claim}
          open={closeOpen}
          onOpenChange={setCloseOpen}
          onNoteOutcome={noteOutcome}
          onOpenMain={openMain}
          onRecordRecoveryAnswer={recordRecoveryAnswer}
        />
        <EditStagesDialog
          claimUuid={claim.uuid}
          stages={claim.stages ?? []}
          open={editStagesOpen}
          onOpenChange={setEditStagesOpen}
        />
        <ReopenDialog claimUuid={claim.uuid} open={reopenOpen} onOpenChange={setReopenOpen} />
      </SafetyRecordFrame>
    </ClaimPageActionsContext.Provider>
  );
}

/** The stepper row while the claim loads, at its real height. */
function StepperSkeleton() {
  return (
    <div className="grid shrink-0 grid-cols-[1fr_minmax(0,1125px)_1fr] items-center gap-2 bg-surface px-4 py-2.5">
      <Skeleton className="col-start-2 h-9 rounded-full" />
      <div className="flex justify-self-end gap-2">
        <Skeleton className="h-9 w-[120px] rounded-xl" />
        <Skeleton className="size-9 rounded-xl" />
        <Skeleton className="size-9 rounded-xl" />
      </div>
    </div>
  );
}
