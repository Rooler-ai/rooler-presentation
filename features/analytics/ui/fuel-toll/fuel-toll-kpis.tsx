"use client";

import { StatsCard } from "@/shared/ui";
import { Card, CardContent } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconFuel, IconReceiptCheck } from "@/shared/ui/icons";
import { formatMoney } from "@/shared/lib/format";
import { periodTrendCaption } from "../../hooks/use-analytics";
import {
  useFuelSpendSeriesQuery,
  useFuelTollPrevTotalsQuery,
  useTollSpendSeriesQuery,
} from "../../hooks/use-fuel-toll-analytics";
import { reportFailure } from "../../lib/report-failure";
import { trendChange } from "../../lib/trend";
import type { AnalyticsPeriod } from "../../model/types";
import { ReportErrorFallback } from "../report-error-fallback";

/**
 * Period totals for the tab: fuel spend and toll spend, each with a "vs
 * last …" trend. Sums the same series the charts plot (shared query cache);
 * only the previous-period baseline is an extra fetch.
 */
export function FuelTollKpis({ period }: { period: AnalyticsPeriod }) {
  const fuel = useFuelSpendSeriesQuery(period);
  const toll = useTollSpendSeriesQuery(period);
  const prev = useFuelTollPrevTotalsQuery(period);
  const changeCaption = periodTrendCaption(period);

  if (fuel.isPending || toll.isPending) {
    return (
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line sm:grid-cols-2">
        {Array.from({ length: 2 }, (_, i) => (
          <Skeleton key={i} className="h-[104px] rounded-none" />
        ))}
      </div>
    );
  }

  // A total summed over a failed request would read "$0" — a real-looking figure.
  const failure = reportFailure([fuel, toll]);
  if (failure) {
    return (
      <Card className="rounded-xl">
        <CardContent>
          <ReportErrorFallback error={failure.error} onRetry={failure.retry} />
        </CardContent>
      </Card>
    );
  }

  const fuelSpend = (fuel.data ?? []).reduce((sum, point) => sum + point.amount, 0);
  const tollSpend = (toll.data ?? []).reduce((sum, point) => sum + point.amount, 0);

  return (
    <div className="grid grid-cols-1 rounded-xl border border-line bg-surface sm:grid-cols-2">
      <StatsCard
        title="Fuel spend"
        value={formatMoney(fuelSpend)}
        change={trendChange(fuelSpend, prev.data?.fuelSpend)}
        changeCaption={changeCaption}
        hint="Fuel purchases of the selected companies in the period, after card discounts."
        icon={<IconFuel />}
      />
      <StatsCard
        title="Toll spend"
        value={formatMoney(tollSpend)}
        change={trendChange(tollSpend, prev.data?.tollSpend)}
        changeCaption={changeCaption}
        hint="Toll charges on the transponders and plates of the selected companies in the period."
        icon={<IconReceiptCheck />}
      />
    </div>
  );
}
