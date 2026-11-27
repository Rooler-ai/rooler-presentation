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
import { useOtherDepositsQuery } from "../../hooks/use-receivables-ar";
import type { AnalyticsPeriod } from "../../model/types";
import { ReportErrorFallback } from "../report-error-fallback";

const dayLabel = (iso: string): string => {
  const day = parseIsoDate(iso);
  return day ? format(day, "MMM d, yyyy") : iso;
};

const countLabel = (count: number | null): string => {
  if (count === null) return "—";
  return count === 1 ? "1 deposit" : `${count} deposits`;
};

/** Money that landed outside load invoicing — refunds, rebates, misc income. */
export function OtherDepositsCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useOtherDepositsQuery(period);

  // Recent first: the latest receipts are the ones worth glancing at.
  const days = [...(data?.days ?? [])].reverse();

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Other deposits</CardTitle>
        <CardDescription className="text-label-tertiary">
          Receipts not tied to loads
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-12 w-40" />
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : days.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-sm text-label-tertiary">
            No other deposits in this period
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="border-b border-line pb-3">
              <div className="text-2xl font-semibold tabular-nums text-label">
                {formatMoney(data?.total ?? 0)}
              </div>
              <div className="text-xs text-label-tertiary">
                {countLabel(data?.count ?? null)} across the period
              </div>
            </div>
            <ul className="max-h-[240px] divide-y divide-line overflow-y-auto">
              {days.map((day) => (
                <li key={day.date} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-label">{dayLabel(day.date)}</div>
                    <div className="text-xs text-label-tertiary">{countLabel(day.count)}</div>
                  </div>
                  <div className="font-mono text-sm tabular-nums text-label">
                    {formatMoney(day.amount)}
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
