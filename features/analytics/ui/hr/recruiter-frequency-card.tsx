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

import { useRecruiterCallFrequencyQuery } from "../../hooks/use-recruiter-calls";
import { formatTalkTime } from "../../lib/format-calls";
import { analyticsReportErrorMessage, RECRUITER_CALLS_PERMISSION } from "../../lib/report-error";
import type { AnalyticsPeriod } from "../../model/types";

/** How much each recruiter dialled, ranked by call volume. */
export function RecruiterFrequencyCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useRecruiterCallFrequencyQuery(period);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Calls per recruiter</CardTitle>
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
            No recruiter calls matched a candidate in this period.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recruiter</TableHead>
                <TableHead className="text-right">Calls</TableHead>
                <TableHead className="text-right">Candidates</TableHead>
                <TableHead className="text-right">Talk time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row) => (
                <TableRow key={row.recruiterId}>
                  <TableCell className="font-medium text-label">{row.name}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-label">
                    {row.totalCalls}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {row.distinctCandidates}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {formatTalkTime(row.totalDurationSeconds)}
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
