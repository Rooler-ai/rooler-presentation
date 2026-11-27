"use client";

import { formatDateTime } from "@/shared/lib/format";
import { HintedLabel } from "@/shared/ui";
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

import { useCandidateCallCorrelationQuery } from "../../hooks/use-recruiter-calls";
import { analyticsReportErrorMessage, RECRUITER_CALLS_PERMISSION } from "../../lib/report-error";
import type { AnalyticsPeriod } from "../../model/types";

/**
 * Calls a candidate received against how far they actually moved in the same
 * window — a rough "are these calls converting" read. It is a correlation, not
 * a causation: the two counts are independent tallies over the same range.
 */
export function CandidateCorrelationCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useCandidateCallCorrelationQuery(period);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Calls vs. pipeline movement</CardTitle>
        <HintedLabel hint="Two independent tallies over the same period — calls a candidate received, and times their pipeline stage changed. Neither drives the other; a candidate can move without a call and vice-versa.">
          Correlation, not causation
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
          <p className="text-sm text-label-secondary">No candidates were called in this period.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead className="text-right">Calls</TableHead>
                <TableHead className="text-right">Stage changes</TableHead>
                <TableHead className="text-right">Last call</TableHead>
                <TableHead className="text-right">Last move</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row) => (
                <TableRow key={row.candidateId}>
                  <TableCell className="font-medium text-label">{row.name}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-label">
                    {row.calls}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {row.stageChanges}
                  </TableCell>
                  {/* `formatDateTime` already answers "—" for a null. */}
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {formatDateTime(row.lastCallAt)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-label-secondary">
                    {formatDateTime(row.lastStageChangeAt)}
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
