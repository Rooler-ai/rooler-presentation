"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney } from "@/shared/lib/format";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useFactoringReserveQuery } from "../../hooks/use-receivables-factoring";
import type { AnalyticsPeriod } from "../../model/types";
import { ReportErrorFallback } from "../report-error-fallback";

function ReserveCell({ label, value, caption }: { label: string; value: string; caption: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-surface-secondary p-4">
      <span className="text-sm text-label-secondary">{label}</span>
      <span className="font-mono text-xl font-semibold tabular-nums text-label">{value}</span>
      <span className="text-xs text-label-tertiary">{caption}</span>
    </div>
  );
}

/**
 * The FACTOR'S reserve on funded invoices — money that is ours but hasn't
 * arrived yet. Not the margin "Reserve" concept (that one has its own tab).
 */
export function FactoringReserveCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useFactoringReserveQuery(period);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Factoring reserve</CardTitle>
        <CardDescription className="text-label-tertiary">
          held by the factor — our money, not received yet · {formatAnalyticsPeriodLabel(period)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-[92px] rounded-lg" />
            ))}
          </div>
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data ? (
          <div className="flex h-[92px] items-center justify-center text-sm text-label-secondary">
            No factored invoices this period.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ReserveCell
              label="Held"
              value={formatMoney(data.reserveHeld)}
              caption={`withheld on ${data.fundedInvoices} funded invoice${data.fundedInvoices === 1 ? "" : "s"}`}
            />
            <ReserveCell
              label="Released"
              value={formatMoney(data.reserveReleased)}
              caption={`paid back on ${data.releasedInvoices} invoice${data.releasedInvoices === 1 ? "" : "s"}`}
            />
            <ReserveCell
              label="Net outstanding"
              value={formatMoney(data.netReserve)}
              caption="still with the factor"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
