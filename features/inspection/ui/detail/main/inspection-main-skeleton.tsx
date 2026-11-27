import {
  SafetyFigureCardsSkeleton,
  SafetyMainColumn,
  SafetyMainPanelSkeleton,
  SafetyMainRow,
} from "@/entities/safety";
import { Skeleton } from "@/shared/ui/components/skeleton";

/**
 * The Main tab while the inspection loads, in its layout: the four cards, the
 * violations table (its title box over three rows), then the four titled
 * panels — the record kit's pieces, as on the claim page.
 */
export function InspectionMainSkeleton() {
  return (
    <SafetyMainColumn busy>
      <div className="bg-surface p-3">
        <SafetyFigureCardsSkeleton />
      </div>
      <div className="flex flex-col bg-surface p-3">
        <div className="flex flex-col gap-1.5 rounded-t-2xl border border-b-0 border-line p-3">
          <h2 className="text-lg/6 font-semibold text-label">Violations</h2>
          <Skeleton className="h-3.5 w-72" />
        </div>
        <div className="flex flex-col gap-px overflow-hidden rounded-b-xl border border-line">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-11 rounded-none" />
          ))}
        </div>
      </div>
      <SafetyMainRow>
        <SafetyMainPanelSkeleton name="inspection-main-standing-skeleton" title="Where it stands" />
        <SafetyMainPanelSkeleton name="inspection-main-deadlines-skeleton" title="Deadlines" />
      </SafetyMainRow>
      <SafetyMainRow>
        <SafetyMainPanelSkeleton name="inspection-main-points-skeleton" title="DataQs and points" />
        <SafetyMainPanelSkeleton
          name="inspection-main-links-skeleton"
          title="Linked records"
          tiles
          grow
        />
      </SafetyMainRow>
    </SafetyMainColumn>
  );
}
