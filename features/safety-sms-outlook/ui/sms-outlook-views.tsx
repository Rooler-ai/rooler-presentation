"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { SMS_SAFETY_RECORD_ENABLED } from "@/shared/config";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui";
import { LazyBoundary } from "@/shared/ui/error-boundary";
import {
  SMS_VIEW_LABELS,
  SMS_VIEW_PARAM,
  availableSmsViews,
  resolveSmsView,
  type SmsView,
} from "../lib/sms-views";
import { MonthlySkeleton, OverviewSkeleton, RecordsSkeleton } from "./view-skeletons";

const OverviewChunk = dynamic(() => import("./overview-board").then((m) => m.OverviewBoard), {
  ssr: false,
  loading: OverviewSkeleton,
});
const RecordsChunk = dynamic(() => import("./records-board").then((m) => m.RecordsBoard), {
  ssr: false,
  loading: RecordsSkeleton,
});
const MonthlyChunk = dynamic(() => import("./monthly-board").then((m) => m.MonthlyBoard), {
  ssr: false,
  loading: MonthlySkeleton,
});

/**
 * The page's `?tab=` views. "Records" needs the release flag and
 * `carrier:read` (every `/carriers/mine/sms*` route requires it); without
 * either the overview draws the outlook alone and `?tab=records` falls back
 * to it. `?view=` (the plan's first name) is read as an alias.
 */
export function useSmsOutlookViews() {
  const searchParams = useSearchParams();
  const canReadCarrier = useCan(PERMISSIONS.CARRIER_READ);
  const recordAllowed = SMS_SAFETY_RECORD_ENABLED && canReadCarrier;
  const param = searchParams.get(SMS_VIEW_PARAM) ?? searchParams.get("view");
  const view = resolveSmsView(param, recordAllowed);
  const tabs = useMemo(
    () =>
      availableSmsViews(recordAllowed).map((value) => ({
        value,
        label: SMS_VIEW_LABELS[value],
      })),
    [recordAllowed],
  );
  return { view, tabs, param: SMS_VIEW_PARAM };
}

/**
 * One view as its own chunk, so a closed view never loads or fetches what
 * only it needs. The hrefs are the strip's own (they keep every other query
 * param, the company selection included).
 */
export function SmsOutlookView({
  view,
  hrefs,
}: {
  view: SmsView;
  hrefs: Partial<Record<SmsView, string>>;
}) {
  if (view === "records") {
    return (
      <LazyBoundary name="safety-sms-records" className="min-h-[320px]">
        <ReportingBoundary name="safety-sms-records-view">
          <RecordsChunk />
        </ReportingBoundary>
      </LazyBoundary>
    );
  }
  if (view === "monthly") {
    return (
      <LazyBoundary name="safety-sms-monthly" className="min-h-[320px]">
        <ReportingBoundary name="safety-sms-monthly-view">
          <MonthlyChunk overviewHref={hrefs.overview ?? "?tab=overview"} />
        </ReportingBoundary>
      </LazyBoundary>
    );
  }
  return (
    <LazyBoundary name="safety-sms-overview" className="min-h-[320px]">
      <ReportingBoundary name="safety-sms-overview-view">
        <OverviewChunk monthlyHref={hrefs.monthly ?? "?tab=monthly"} />
      </ReportingBoundary>
    </LazyBoundary>
  );
}
