"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { useUtilizationGapsQuery } from "../hooks/use-analytics";
import type { AnalyticsPeriod } from "../model/types";
import { ReportErrorFallback } from "./report-error-fallback";

/**
 * Why driver-days went uncovered — a ranked list with a proportional bar per
 * reason (the top-drivers card pattern), the share of all uncovered days on
 * the bar's right.
 */
export function UtilizationGapCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useUtilizationGapsQuery(period);
  const maxDays = data?.[0]?.days ?? 0;

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Utilization gaps</CardTitle>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data?.length ? (
          <p className="text-sm text-label-secondary">No uncovered driver-days this period.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.map((gap) => (
              <li key={gap.reason} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm text-label">{gap.reason}</span>
                  {/* null = share not reported (BAC-331) — "—", never "0%". */}
                  <span className="shrink-0 font-mono text-sm font-medium tabular-nums text-label">
                    {gap.sharePct === null ? "—" : `${gap.sharePct.toFixed(0)}%`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-1.5 flex-1 rounded-full bg-chart-1/15">
                    <div
                      className="h-full rounded-full bg-chart-1"
                      style={{
                        width: `${maxDays ? Math.max(4, Math.round((gap.days / maxDays) * 100)) : 0}%`,
                      }}
                    />
                  </div>
                  <span className="shrink-0 text-xs text-label-tertiary">
                    {gap.days} driver-day{gap.days === 1 ? "" : "s"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
