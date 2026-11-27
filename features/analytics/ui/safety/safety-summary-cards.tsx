"use client";

import { StatsGrid } from "@/shared/ui";
import { Card, CardContent } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  IconAlertTriangle,
  IconClipboardCheck,
  IconCurrencyDollar,
  IconShield02,
} from "@/shared/ui/icons";
import { formatMoney } from "@/shared/lib/format";

import type { SafetySummaryFigures } from "../../api/safety-analytics";
import { periodTrendCaption } from "../../hooks/use-analytics";
import { useSafetySummaryWithPrevQuery } from "../../hooks/use-safety-analytics";
import { trendChange, trendChangePt } from "../../lib/trend";
import type { AnalyticsPeriod } from "../../model/types";
import { ByCompanyTable, type ByCompanyColumn } from "../by-company-table";
import { ReportErrorFallback } from "../report-error-fallback";

const int = (value: number): string => value.toLocaleString("en-US");
const moneyOrDash = (value: number | null): string => (value === null ? "—" : formatMoney(value));
const pctOrDash = (value: number | null): string => (value === null ? "—" : `${value.toFixed(0)}%`);

/** The summary's figures per selected company, in the cards' order. */
const SAFETY_BY_COMPANY_COLUMNS: ByCompanyColumn<SafetySummaryFigures>[] = [
  { id: "open", header: "Open claims", cell: (f) => int(f.openClaimsCount) },
  { id: "open-amount", header: "Open amount", cell: (f) => moneyOrDash(f.openClaimsAmount) },
  { id: "closed", header: "Closed claims", cell: (f) => int(f.closedClaimsCount) },
  { id: "inspections", header: "Inspections", cell: (f) => int(f.inspections) },
  { id: "clean", header: "Clean rate", cell: (f) => pctOrDash(f.cleanRatePct) },
  { id: "violations", header: "Violations", cell: (f) => int(f.violations) },
  { id: "points", header: "SMS points", cell: (f) => int(f.smsPoints) },
  { id: "cost", header: "Safety cost", cell: (f) => moneyOrDash(f.safetyCost) },
];

/**
 * The period's safety figures across the selected companies
 * (`analytics/safety-summary`, BAC-514) with vs-previous trends: open
 * claims, the clean rate, SMS points and the safety cost. The arrows read as
 * the P&L's do — more claims, more points, more cost is "up"; the reader
 * knows which way is good.
 */
export function SafetySummaryCards({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useSafetySummaryWithPrevQuery(period);
  const changeCaption = periodTrendCaption(period);

  // A failed request is not a loading one — without this the row stayed a skeleton.
  if (isError && !data) {
    return (
      <Card className="rounded-xl">
        <CardContent>
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        </CardContent>
      </Card>
    );
  }

  if (isPending || !data) {
    return (
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line min-[1200px]:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[104px] rounded-none" />
        ))}
      </div>
    );
  }

  const { current, previous } = data;
  return (
    <div className="flex flex-col gap-3">
      <StatsGrid
        stats={[
          {
            title: "Open claims",
            value: int(current.openClaimsCount),
            change: trendChange(current.openClaimsCount, previous?.openClaimsCount),
            changeCaption,
            hint: `Claims open at the end of the period, ${moneyOrDash(current.openClaimsAmount)} in total; ${int(current.closedClaimsCount)} closed in the period (${moneyOrDash(current.closedClaimsAmount)}).`,
            icon: <IconShield02 />,
          },
          {
            title: "Clean inspections",
            value: pctOrDash(current.cleanRatePct),
            change: trendChangePt(current.cleanRatePct, previous?.cleanRatePct),
            changeCaption,
            hint: `${int(current.cleanInspections)} of ${int(current.inspections)} inspections in the period found no violation. The change is in percentage points.`,
            icon: <IconClipboardCheck />,
          },
          {
            title: "SMS points",
            value: int(current.smsPoints),
            change: trendChange(current.smsPoints, previous?.smsPoints),
            changeCaption,
            hint: `Rooler's SMS estimate for the period from ${int(current.violations)} violations still counting, at today's time weights.`,
            icon: <IconAlertTriangle />,
          },
          {
            title: "Safety cost",
            value: moneyOrDash(current.safetyCost),
            change: trendChange(current.safetyCost, previous?.safetyCost),
            changeCaption,
            hint: "Claims plus inspections cost in the period — the same sum the monthly chart below adds up.",
            icon: <IconCurrencyDollar />,
          },
        ]}
      />
      <ByCompanyTable
        rows={current.byCompany}
        columns={SAFETY_BY_COMPANY_COLUMNS}
        minWidth="min-w-[960px]"
      />
    </div>
  );
}
