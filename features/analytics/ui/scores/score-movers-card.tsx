"use client";

import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import {
  CompanyBadge,
  EntityLink,
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

import { useScoreMoversQuery } from "../../hooks/use-scores-analytics";
import { analyticsReportErrorMessage } from "../../lib/report-error";
import {
  formatScore,
  formatScoreChange,
  moverHref,
  moversDisplay,
  SCORE_METRIC_SUBJECT,
} from "../../lib/scores";
import type { ScoreMetric } from "../../model/scores";
import { ScoreBandBadge } from "./score-band-badge";

const NAME_HEADER: Record<ScoreMetric, string> = {
  safety: "Driver",
  behavioral: "Driver",
  truck_health: "Truck",
  unit: "Truck",
  hiring: "Hire",
};

/**
 * The drivers or trucks whose score moved most over the last 30 days,
 * biggest change first. The caller renders it only with the entity's read
 * grant. Hiring has no list by design and shows the backend's reason.
 */
export function ScoreMoversCard({ metric }: { metric: ScoreMetric }) {
  const { data, isPending, isError, error, refetch } = useScoreMoversQuery(metric, true);
  const showCompany = useShowCompanyColumn();
  const subject = SCORE_METRIC_SUBJECT[metric];

  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle>Biggest changes</CardTitle>
        <p className="text-xs text-label-tertiary">
          {data?.as_of && data.compared_to
            ? `${formatDate(data.as_of)} compared with ${formatDate(data.compared_to)}`
            : "Today compared with 30 days ago"}
        </p>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[200px] w-full" />
        ) : isError ? (
          <CompactErrorFallback
            message={analyticsReportErrorMessage(error)}
            onRetry={() => void refetch()}
            className="items-start [&>span]:overflow-visible [&>span]:whitespace-normal"
          />
        ) : (
          <MoversBody data={data} metric={metric} subject={subject} showCompany={showCompany} />
        )}
      </CardContent>
    </Card>
  );
}

function MoversBody({
  data,
  metric,
  subject,
  showCompany,
}: {
  data: NonNullable<ReturnType<typeof useScoreMoversQuery>["data"]>;
  metric: ScoreMetric;
  subject: string;
  showCompany: boolean;
}) {
  const display = moversDisplay(data);
  if (display.kind === "reason") {
    return <p className="text-sm text-label-secondary">{display.reason}</p>;
  }
  if (display.kind === "empty") {
    return (
      <p className="text-sm text-label-secondary">
        No changes to show yet. This list compares today with 30 days ago, so it fills in once{" "}
        {subject} have scores a month apart.
      </p>
    );
  }

  return (
    <GridTable minWidth="min-w-[640px]">
      <TableHeader className="bg-surface-secondary">
        <TableRow className="border-line hover:bg-transparent">
          <TableHead className={gridTableHeadCellClass}>{NAME_HEADER[metric]}</TableHead>
          {showCompany ? <TableHead className={gridTableHeadCellClass}>Company</TableHead> : null}
          <TableHead className={cn(gridTableHeadCellClass, "text-right")}>Score</TableHead>
          <TableHead className={cn(gridTableHeadCellClass, "text-right")}>30 days ago</TableHead>
          <TableHead className={cn(gridTableHeadCellClass, "text-right")}>Change</TableHead>
          <TableHead className={gridTableHeadCellClass}>Band</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.items.map((item) => {
          const href = moverHref(metric, item.uuid);
          const name = item.name || "Unnamed";
          return (
            <TableRow key={item.uuid} className="border-line hover:bg-transparent">
              <TableCell className={cn(gridTableBodyCellClass, "max-w-[240px] px-3")}>
                {href ? <EntityLink href={href}>{name}</EntityLink> : name}
              </TableCell>
              {showCompany ? (
                <TableCell className={cn(gridTableBodyCellClass, "px-3")}>
                  <CompanyBadge company={item.company} narrowOnClick />
                </TableCell>
              ) : null}
              <TableCell className={cn(gridTableBodyCellClass, "px-3 text-right tabular-nums")}>
                {formatScore(item.score)}
              </TableCell>
              <TableCell className={cn(gridTableBodyCellClass, "px-3 text-right tabular-nums")}>
                {formatScore(item.previous_score)}
              </TableCell>
              <TableCell
                className={cn(
                  gridTableBodyCellClass,
                  "px-3 text-right font-medium tabular-nums",
                  item.change > 0 && "text-accent-green",
                  item.change < 0 && "text-accent-red",
                )}
              >
                {formatScoreChange(item.change)}
              </TableCell>
              <TableCell className={cn(gridTableBodyCellClass, "px-3")}>
                <ScoreBandBadge band={item.band} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </GridTable>
  );
}
