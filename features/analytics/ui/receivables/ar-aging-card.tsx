"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { EntityLink } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney } from "@/shared/lib/format";
import { useArInvoiceAgingQuery } from "../../hooks/use-receivables-ar";
import { useArAgingDrillDown } from "../../hooks/use-drill-down";
import { AR_AGING_REPORT_HREF } from "../../lib/drill-down";
import type { AnalyticsPeriod } from "../../model/types";
import { DrillDownLink } from "../drill-down-link";
import type { ArAgingBucket } from "../../api/receivables-ar";
import { ReportErrorFallback } from "../report-error-fallback";

/**
 * Warm-up by age: current stays on the brand color, overdue buckets heat from
 * amber to the status red as invoices get older. Full literal class names so
 * Tailwind sees every utility.
 */
const BUCKET_BAR: Record<string, string> = {
  current: "bg-chart-1",
  "1-30": "bg-chart-3",
  "31-60": "bg-accent-orange",
  "61-90": "bg-accent-red",
  "90+": "bg-status-red",
};

const countLabel = (count: number | null): string => {
  if (count === null) return "—";
  return count === 1 ? "1 invoice" : `${count} invoices`;
};

function AgingRow({
  bucket,
  max,
  href,
}: {
  bucket: ArAgingBucket;
  max: number;
  /** The invoices of this bucket, when the AR list can be narrowed to them. */
  href: string | null;
}) {
  const widthPct =
    max > 0 ? Math.max((bucket.outstanding / max) * 100, bucket.outstanding > 0 ? 2 : 0) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <DrillDownLink
          href={bucket.outstanding > 0 ? href : null}
          className="font-medium text-label"
        >
          {bucket.label}
        </DrillDownLink>
        <span className="flex items-baseline gap-2">
          <span className="text-xs text-label-tertiary">{countLabel(bucket.invoiceCount)}</span>
          <span className="font-mono tabular-nums text-label">
            {formatMoney(bucket.outstanding)}
          </span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-secondary">
        <div
          className={`h-full rounded-full ${BUCKET_BAR[bucket.key] ?? "bg-chart-4"}`}
          style={{ width: `${widthPct}%` }}
        />
      </div>
    </div>
  );
}

/** Outstanding AR sliced into aging buckets — the collections risk picture. */
export function ArAgingCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useArInvoiceAgingQuery(period);
  const bucketHref = useArAgingDrillDown();

  const buckets = data ?? [];
  const total = buckets.reduce((sum, bucket) => sum + bucket.outstanding, 0);
  const max = buckets.reduce((peak, bucket) => Math.max(peak, bucket.outstanding), 0);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle className="flex items-baseline justify-between gap-3">
          <span>Invoice aging</span>
          <EntityLink href={AR_AGING_REPORT_HREF} className="text-xs">
            Aging report
          </EntityLink>
        </CardTitle>
        <CardDescription className="text-label-tertiary">
          Outstanding receivables by invoice age
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : buckets.length === 0 || total === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-label-tertiary">
            No outstanding invoices in this period
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between border-b border-line pb-3 text-sm">
              <span className="text-label-secondary">Total outstanding</span>
              <span className="font-mono font-medium tabular-nums text-label">
                {formatMoney(total)}
              </span>
            </div>
            {buckets.map((bucket) => (
              <AgingRow key={bucket.key} bucket={bucket} max={max} href={bucketHref(bucket.key)} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
