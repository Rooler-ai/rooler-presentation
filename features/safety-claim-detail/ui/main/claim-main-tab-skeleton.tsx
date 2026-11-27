import {
  SafetyFigureCardsSkeleton,
  SafetyMainColumn,
  SafetyMainPanelSkeleton,
  SafetySkeletonLine,
} from "@/entities/safety";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { ClaimMainRow } from "./claim-main-row";

/**
 * The Main tab while the claim loads: the same panels at the same sizes —
 * four money cards, the What happened box and the four titled panels (each
 * sized to its content) — with bars where the figures and lines will be.
 */
export function ClaimMainTabSkeleton() {
  return (
    <SafetyMainColumn busy>
      <div className="flex flex-col gap-3 bg-surface p-3">
        <SafetyFigureCardsSkeleton />
        <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
          <div className="flex items-center justify-between gap-3 bg-surface-card p-3">
            <h2 className="text-base/6 font-semibold text-label">What happened</h2>
            <Skeleton className="h-6 w-40 rounded-lg" />
          </div>
          <div className="px-3 py-2">
            <SafetySkeletonLine box="h-5" bar="h-3 w-2/3" />
          </div>
        </div>
      </div>

      <ClaimMainRow>
        <SafetyMainPanelSkeleton name="claim-main-standing-skeleton" title="Where it stands" />
        <SafetyMainPanelSkeleton name="claim-main-deadlines-skeleton" title="Deadlines" />
      </ClaimMainRow>
      <ClaimMainRow>
        <SafetyMainPanelSkeleton name="claim-main-fault-skeleton" title="Fault and coverage" />
        <SafetyMainPanelSkeleton name="claim-main-links-skeleton" title="Linked records" tiles />
      </ClaimMainRow>
    </SafetyMainColumn>
  );
}
