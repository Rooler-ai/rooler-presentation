"use client";

import { format } from "date-fns";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney, parseIsoDate } from "@/shared/lib/format";
import { useArInvoicesUpcomingQuery } from "../../hooks/use-receivables-ar";
import type { AnalyticsPeriod } from "../../model/types";
import { ReportErrorFallback } from "../report-error-fallback";

const dueLabel = (iso: string): string => {
  const day = parseIsoDate(iso);
  return day ? format(day, "MMM d, yyyy") : iso;
};

const countLabel = (count: number | null): string => {
  if (count === null) return "—";
  return count === 1 ? "1 invoice" : `${count} invoices`;
};

/** Cash forecast: what's expected to land, by due date, overdue flagged red. */
export function ArUpcomingCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useArInvoicesUpcomingQuery(period);

  // The backend fills every day of the range; a day with nothing due is
  // noise in a cash forecast, so only the days that carry an invoice stay.
  const entries = (data ?? []).filter(
    (entry) => entry.expected > 0 || entry.overdue > 0 || (entry.invoiceCount ?? 0) > 0,
  );
  const totalExpected = entries.reduce((sum, entry) => sum + entry.expected, 0);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Expected collections</CardTitle>
        <CardDescription className="text-label-tertiary">
          Invoices coming due — the cash inflow forecast
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : entries.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-sm text-label-tertiary">
            No invoices due in this period
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between border-b border-line pb-3 text-sm">
              <span className="text-label-secondary">Total expected</span>
              <span className="font-mono font-medium tabular-nums text-label">
                {formatMoney(totalExpected)}
              </span>
            </div>
            <ul className="max-h-[240px] divide-y divide-line overflow-y-auto">
              {entries.map((entry) => (
                <li key={entry.date} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-label">{dueLabel(entry.date)}</div>
                    <div className="text-xs text-label-tertiary">
                      {countLabel(entry.invoiceCount)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm tabular-nums text-label">
                      {formatMoney(entry.expected)}
                    </div>
                    {entry.overdue > 0 && (
                      <div className="text-xs font-medium text-status-red">
                        {formatMoney(entry.overdue)} overdue
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
