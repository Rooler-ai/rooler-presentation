"use client";

import { useMemo } from "react";

import {
  SafetyDotList,
  SafetyMainPanel,
  SafetyPanelEmpty,
  SafetyProgress,
  SafetyToneChip,
  SafetyToneDot,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type { ClaimDetailRead, ClaimTaskRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { IconClipboard } from "@/shared/ui/icons";

import { claimOutcome, claimStanding } from "../../lib/claim-main";
import { claimantName, isAgainstUsClaim, isClaimClosed } from "../../lib/claim-labels";
import { isTaskOverdue } from "../../lib/claim-tasks";
import { useClaimPageActions } from "../claim-page-actions";
import { linkButtonClass } from "../primitives";

/** The open tasks listed before "+N more"; the rest are a click away. */
const SHOWN_TASKS = 3;

/**
 * A closed claim's card in Where it stands' place (FRONTEND-320 #12): the
 * outcome — "Paid in full · $1,840.00 to Test Shipper DC · no signed release"
 * — then each stage skipped on the way and why.
 */
function ClaimOutcomeCard({ claim }: { claim: ClaimDetailRead }) {
  const outcome = useMemo(() => claimOutcome(claim), [claim]);
  return (
    <SafetyMainPanel
      name="claim-main-outcome"
      title="Outcome"
      chip={<SafetyToneChip label={outcome.chip} tone="success" />}
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm/5 font-medium text-label">{outcome.line}</p>
        {outcome.skipped.length > 0 ? (
          <>
            <hr className="border-line" />
            <SafetyDotList
              label="Skipped stages"
              items={outcome.skipped.map((stage) => ({
                key: stage.key,
                title: `${stage.name} · skipped`,
                sub: stage.reason,
                tone: "muted",
              }))}
            />
          </>
        ) : null}
      </div>
    </SafetyMainPanel>
  );
}

/**
 * Where it stands (Figma 5949:97693): "Stage 4 of 6", the current stage and
 * since when, "1 of 4 tasks done" over a progress bar, then the stage's open
 * tasks (an orange dot each, red once overdue) and Open tasks → the Tasks tab.
 * A driver injury adds "Left before closing": the close check's blocks
 * (OSHA log, full duty, the ability answer or the new certificate). A closed
 * claim shows its outcome instead.
 */
export function WhereItStands({
  claim,
  tasks,
  tasksPending,
  tasksError,
  onOpenTasks,
}: {
  claim: ClaimDetailRead;
  tasks: readonly ClaimTaskRead[];
  tasksPending: boolean;
  tasksError: boolean;
  onOpenTasks: () => void;
}) {
  // "Charge the driver" shows only to those who may charge one, as on the board.
  const canPayroll = useCan(PERMISSIONS.AP_PAYROLL_CREATE);
  const canReadClaims = useCan(PERMISSIONS.CLAIM_READ);
  const canCharge = canPayroll && canReadClaims;
  const standing = useMemo(
    () => claimStanding(claim, tasks, { canCharge }),
    [claim, tasks, canCharge],
  );
  const more = standing.open.length - SHOWN_TASKS;
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const { requestAddPerson } = useClaimPageActions();
  // A claim against us has someone claiming from us: say when nobody is named yet (FRONTEND-320 #12).
  const noClaimant = isAgainstUsClaim(claim) && !claimantName(claim);
  const left = claim.claim_type === "driver_injury" ? (claim.close_check?.blocks ?? []) : [];

  if (isClaimClosed(claim)) return <ClaimOutcomeCard claim={claim} />;

  return (
    <SafetyMainPanel
      name="claim-main-standing"
      title="Where it stands"
      chip={standing.chip ? <SafetyToneChip label={standing.chip} /> : null}
      footer={
        <Button variant="outline" className={safetyPanelButtonClass} onClick={onOpenTasks}>
          <IconClipboard aria-hidden />
          Open tasks
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <SafetyProgress
          line={standing.stageLine}
          done={standing.done}
          total={standing.total}
          noun="tasks"
          pending={tasksPending}
        />
        {tasksError ? (
          <SafetyPanelEmpty>Couldn’t load the tasks.</SafetyPanelEmpty>
        ) : standing.open.length > 0 ? (
          <>
            <hr className="border-line" />
            <SafetyDotList
              label="Open tasks"
              items={standing.open.slice(0, SHOWN_TASKS).map((task) => {
                const overdue = isTaskOverdue(task);
                return {
                  key: task.uuid,
                  title: task.title,
                  tone: overdue ? "danger" : "warning",
                  srNote: overdue ? ", overdue" : undefined,
                };
              })}
            />
            {more > 0 ? (
              <p className="pl-4 text-xs/4 font-medium text-label-secondary">
                {more} more on the Tasks tab
              </p>
            ) : null}
          </>
        ) : null}
        {left.length > 0 ? (
          <>
            <hr className="border-line" />
            <p className="text-xs/4 font-semibold text-label-secondary">Left before closing</p>
            <ul aria-label="Left before closing" className="flex flex-col gap-1.5">
              {left.map((text) => (
                <li key={text} className="flex items-start gap-2 text-sm/5 font-medium text-label">
                  <span className="flex h-5 items-center">
                    <SafetyToneDot tone="danger" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {noClaimant ? (
          <>
            <hr className="border-line" />
            <p className="flex flex-wrap items-center gap-x-2 text-sm/5 font-medium text-label-tertiary">
              No claimant yet
              {canUpdate ? (
                <>
                  <span aria-hidden>·</span>
                  <button
                    type="button"
                    className={linkButtonClass}
                    onClick={() => requestAddPerson("claimant")}
                  >
                    Add the claimant
                  </button>
                </>
              ) : null}
            </p>
          </>
        ) : null}
      </div>
    </SafetyMainPanel>
  );
}
