"use client";

import { ReportingBoundary, StatTrendCard } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  useCandidatesSummaryQuery,
  type CandidatesSummaryParams,
} from "../hooks/use-candidates-summary-query";

const GRID = "grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-5";

/** A tile whose count couldn't be read (the interceptor reports the failure). */
const NO_VALUE = "—";

/**
 * The five KPI tiles over the Candidates board (both views), from
 * `GET /hr/candidates/summary` under the toolbar's search and filters — so
 * they always describe the rows on screen:
 *
 * - **In the pipeline** — candidates in an open phase (lead, interview, PES).
 * - **Your move** — open ones with a blocker the company's team has to act on.
 * - **Over the time limit** — open ones past their stage's time limit.
 * - **Hired, last 30 days** — every hire, so it can differ from the recruiting
 *   overview (applicants only).
 * - **Leads, last 30 days** — candidates created in the last 30 days.
 */
export function CandidatesKpiStrip(params: CandidatesSummaryParams) {
  return (
    // Figma 6949:112773 is a 132px strip: the tiles sit 12px from its sides and 20px from its
    // top and bottom edges.
    <div className="shrink-0 border-b border-line bg-surface px-3 py-5">
      <ReportingBoundary name="hr-candidates-kpis" variant="compact" fallbackClassName="h-[94px]">
        <KpiTiles {...params} />
      </ReportingBoundary>
    </div>
  );
}

function KpiTiles({ search, filters }: CandidatesSummaryParams) {
  const summary = useCandidatesSummaryQuery({ search, filters });

  if (summary.isLoading) {
    return (
      <div className={GRID}>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[94px] rounded-2xl" />
        ))}
      </div>
    );
  }

  const data = summary.data;
  const count = (value: number | undefined) => value?.toLocaleString() ?? NO_VALUE;
  const tiles = [
    { key: "pipeline", label: "In the pipeline", value: count(data?.in_pipeline) },
    { key: "your-move", label: "Your move", value: count(data?.your_move) },
    { key: "over-limit", label: "Over the time limit", value: count(data?.over_time_limit) },
    { key: "hired-30", label: "Hired, last 30 days", value: count(data?.hired_last_30d) },
    { key: "leads-30", label: "Leads, last 30 days", value: count(data?.leads_last_30d) },
  ];

  return (
    <div className={GRID}>
      {tiles.map((tile) => (
        <StatTrendCard
          key={tile.key}
          label={tile.label}
          value={tile.value}
          valueClassName="text-[28px]/10"
        />
      ))}
    </div>
  );
}
