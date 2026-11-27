"use client";

import { ReportingBoundary } from "@/shared/ui";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { useSmsOverviewQuery } from "../hooks/use-sms-record";
import { RecordsCard } from "./records-card";
import { RecordsSkeleton } from "./view-skeletons";

const panel = "shrink-0 bg-surface p-3";

/**
 * Safety › SMS outlook › Records: the 24-month window behind the figures as
 * one tabbed list — inspections, crashes (with their preventability),
 * violations and disputes — whose rows open the record's own page.
 */
export function RecordsBoard() {
  const query = useSmsOverviewQuery(true);
  const overview = query.data;

  if (!overview && query.isPending) return <RecordsSkeleton />;
  if (!overview) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
        <div className={panel}>
          <CompactErrorFallback
            message="Couldn't load your safety record."
            onRetry={() => void query.refetch()}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1">
      <div className={`${panel} flex min-h-0 flex-1 flex-col`}>
        <ReportingBoundary name="safety-sms-record-records" variant="compact">
          <RecordsCard overview={overview} />
        </ReportingBoundary>
      </div>
      <p className="px-3 pt-1 pb-3 text-xs/4 text-label-tertiary">{overview.footnote}</p>
    </div>
  );
}
