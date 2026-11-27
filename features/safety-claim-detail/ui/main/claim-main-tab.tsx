"use client";

import { SafetyMainColumn, SafetyMainSection } from "@/entities/safety";
import type { ClaimDetailRead, ClaimTaskRead } from "@/shared/api/generated/models";

import { useClaimOverviewQuery } from "../../hooks/use-claim-main-queries";
import { BackToDriving } from "./back-to-driving";
import { ClaimMainRow } from "./claim-main-row";
import { ClaimOverview } from "./claim-overview";
import { Deadlines } from "./deadlines";
import { FaultAndCoverage } from "./fault-and-coverage";
import { LinkedRecords } from "./linked-records";
import { WhereItStands } from "./where-it-stands";

/**
 * The claim's Main tab (Figma 5928:96245, plan docs/tasks/claim-detail-redesign.md
 * "Main tab"): on the secondary background, 4px apart — the money strip over
 * "What happened" in one panel, then Where it stands (a closed claim's
 * outcome) | Deadlines and Fault and coverage (a driver injury's Back to
 * driving) | Linked records, every panel sized to its content. The overview
 * (`GET …/overview`) adds the backend-worded rows the detail doesn't carry.
 */
export function ClaimMainTab({
  claim,
  tasks,
  tasksPending,
  tasksError,
  onOpenTasks,
  onLinkUnits,
}: {
  claim: ClaimDetailRead;
  tasks: readonly ClaimTaskRead[];
  tasksPending: boolean;
  tasksError: boolean;
  /** The Tasks tab on the current stage. */
  onOpenTasks: () => void;
  /** Linked records' "Link them" (no truck or driver): where the units are picked. */
  onLinkUnits?: () => void;
}) {
  const overview = useClaimOverviewQuery(claim.uuid);
  const injury = claim.claim_type === "driver_injury";

  return (
    <SafetyMainColumn>
      <SafetyMainSection label="Overview" name="claim-main-overview">
        <ClaimOverview claim={claim} />
      </SafetyMainSection>

      <ClaimMainRow>
        <WhereItStands
          claim={claim}
          tasks={tasks}
          tasksPending={tasksPending}
          tasksError={tasksError}
          onOpenTasks={onOpenTasks}
        />
        <Deadlines claim={claim} overview={overview.data?.deadlines ?? null} />
      </ClaimMainRow>

      <ClaimMainRow>
        {injury ? (
          <BackToDriving claim={claim} />
        ) : (
          <FaultAndCoverage claim={claim} overview={overview.data?.fault_and_coverage ?? null} />
        )}
        <LinkedRecords claim={claim} onLinkUnits={onLinkUnits} />
      </ClaimMainRow>
    </SafetyMainColumn>
  );
}
