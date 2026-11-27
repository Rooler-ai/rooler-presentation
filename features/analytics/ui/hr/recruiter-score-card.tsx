"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { HintedLabel } from "@/shared/ui";

import { useRecruiterCallScoreSummaryQuery } from "../../hooks/use-recruiter-calls";
import { formatRate, formatScoreAverage } from "../../lib/format-calls";
import { analyticsReportErrorMessage, RECRUITER_CALLS_PERMISSION } from "../../lib/report-error";
import type { AnalyticsPeriod } from "../../model/types";

/**
 * The quality rollup. Only scored calls count, so the "Scored" column is the
 * denominator for every figure beside it — a recruiter with 40 calls and 2
 * scored has averages drawn from those 2.
 */
export function RecruiterScoreCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useRecruiterCallScoreSummaryQuery(period);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Call quality</CardTitle>
        <HintedLabel hint="Averaged over this recruiter's calls that finished scoring in the period — calls still processing, failed, or never matched to a candidate are excluded.">
          Scored calls only
        </HintedLabel>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError ? (
          <CompactErrorFallback
            message={analyticsReportErrorMessage(error, { permission: RECRUITER_CALLS_PERMISSION })}
            onRetry={() => void refetch()}
            /* The fallback truncates to one line; the permission copy is a
               sentence, so let it wrap and top-align the icon beside it. */
            className="items-start [&>span]:overflow-visible [&>span]:whitespace-normal"
          />
        ) : !data?.length ? (
          <p className="text-sm text-label-secondary">
            No calls have finished scoring in this period yet.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recruiter</TableHead>
                <TableHead className="text-right">Scored</TableHead>
                <TableHead className="text-right">Politeness</TableHead>
                <TableHead className="text-right">Objections</TableHead>
                <TableHead className="text-right">Criteria met</TableHead>
                <TableHead className="text-right">Off script</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row) => (
                <TableRow key={row.recruiterId}>
                  <TableCell className="font-medium text-label">{row.name}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-label">
                    {row.scoredCalls}
                  </TableCell>
                  {/* Every figure below is nullable: "—" means not measured,
                      never a measured zero (BAC-331). */}
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {formatScoreAverage(row.avgPoliteness)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {formatScoreAverage(row.avgObjectionHandling)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {formatRate(row.criteriaMetRate)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {formatRate(row.offScriptRate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
