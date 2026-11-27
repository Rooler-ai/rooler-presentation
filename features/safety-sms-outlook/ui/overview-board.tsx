"use client";

import { useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { SmsOverviewResponse } from "@/shared/api/generated/models";
import { SMS_SAFETY_RECORD_ENABLED } from "@/shared/config";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary, ScopedLink, useScopedRouter } from "@/shared/ui";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconArrowLeft } from "@/shared/ui/icons";
import { useSmsOutlookContext } from "../hooks/sms-outlook-context";
import { useSmsOverviewQuery } from "../hooks/use-sms-record";
import { mergedBasics, verdict as buildVerdict } from "../lib/overview-model";
import { SMS_CATEGORY_PARAM } from "../lib/sms-views";
import { BasicCard } from "./basic-card";
import { CategoryDetail } from "./category-detail";
import { ScenarioBar } from "./scenario-bar";
import { VerdictStrip } from "./verdict-strip";
import { OverviewSkeleton } from "./view-skeletons";

const panel = "shrink-0 bg-surface p-3";

/** The page's app-relative path with one query param changed (every other param kept). */
function useCategoryNavigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useScopedRouter();
  // The org segment is the router's; the path it takes is app-relative.
  const appPath = pathname.replace(/^\/[^/]+/, "");
  const hrefFor = useCallback(
    (category: string | null) => {
      const params = new URLSearchParams(searchParams);
      if (category) params.set(SMS_CATEGORY_PARAM, category);
      else params.delete(SMS_CATEGORY_PARAM);
      const query = params.toString();
      return query ? `${appPath}?${query}` : appPath;
    },
    [appPath, searchParams],
  );
  return {
    category: searchParams.get(SMS_CATEGORY_PARAM),
    hrefFor,
    open: (category: string) => router.push(hrefFor(category)),
  };
}

/**
 * Safety › SMS outlook › Overview: today's standing and the 12-month outlook
 * on one screen — the verdict panel (the categories over their threshold,
 * the data source, the 24-month figures), then the BASIC cards under the
 * scenario bar, each the record's percentile and the outlook's direction for
 * one BASIC. A card opens its category in place of the cards
 * (`?category=`), with the browser's back button the way out. The record
 * (`GET /safety/carriers/mine/sms`) is behind its flag and `carrier:read`;
 * without it the cards draw the outlook alone.
 */
export function OverviewBoard({ monthlyHref }: { monthlyHref: string }) {
  const canReadRecord = useCan(PERMISSIONS.CARRIER_READ);
  const recordAllowed = SMS_SAFETY_RECORD_ENABLED && canReadRecord;
  const recordQuery = useSmsOverviewQuery(recordAllowed);
  const outlook = useSmsOutlookContext();
  const overview: SmsOverviewResponse | undefined = recordAllowed ? recordQuery.data : undefined;
  const data = outlook.data;
  const nav = useCategoryNavigation();

  const pending =
    (recordAllowed && !overview && recordQuery.isPending) || (!data && outlook.query.isPending);
  const failed =
    (recordAllowed && !overview && recordQuery.isError) || (!data && outlook.query.isError);

  if (pending) return <OverviewSkeleton />;
  if (failed && !overview && !data) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
        <div className={panel}>
          <CompactErrorFallback
            message="Couldn't load the SMS outlook."
            onRetry={() => {
              void outlook.query.refetch();
              if (recordAllowed) void recordQuery.refetch();
            }}
          />
        </div>
      </div>
    );
  }

  const cards = mergedBasics(overview, data);
  const verdict = buildVerdict(overview, data, cards);
  const opened = nav.category ? cards.find((c) => c.record?.key === nav.category) : undefined;

  const scenarioBar = data ? (
    <ScenarioBar
      outlook={data}
      clean={outlook.clean}
      powerUnits={outlook.powerUnits}
      assumeWon={outlook.assumeWon}
      canReadDisputes={outlook.canReadDisputes}
      onCleanChange={outlook.setClean}
      onPowerUnitsChange={outlook.setPowerUnits}
      onToggleDispute={outlook.toggleDispute}
      onReset={outlook.reset}
    />
  ) : null;

  const refetchError = outlook.failedRefetch ? (
    <CompactErrorFallback
      message="Couldn't update the outlook with this scenario."
      onRetry={() => void outlook.query.refetch()}
    />
  ) : null;

  // One category, in place of the overview: the way back is the link or the browser.
  if (opened?.record) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1">
        <div className={cn(panel, "flex flex-wrap items-center justify-between gap-x-6 gap-y-2")}>
          <ScopedLink
            href={nav.hrefFor(null)}
            className="flex items-center gap-1.5 text-sm/5 font-medium text-label-secondary hover:text-label"
          >
            <IconArrowLeft aria-hidden className="size-4" />
            All categories
          </ScopedLink>
          {scenarioBar}
        </div>
        {refetchError ? <div className={panel}>{refetchError}</div> : null}
        <div
          aria-busy={outlook.isUpdating}
          className={cn(panel, "flex-1 transition-opacity", outlook.isUpdating && "opacity-70")}
        >
          <ReportingBoundary name="safety-sms-category" variant="compact">
            <CategoryDetail
              key={opened.key}
              card={{ ...opened, record: opened.record }}
              outlook={data}
              inspections={overview?.inspections?.inspections ?? null}
              monthlyHref={monthlyHref}
            />
          </ReportingBoundary>
        </div>
        {overview?.footnote ? (
          <p className="px-3 pt-1 pb-3 text-xs/4 text-label-tertiary">{overview.footnote}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1">
      <div className={panel}>
        <ReportingBoundary name="safety-sms-verdict" variant="compact">
          <VerdictStrip
            verdict={verdict}
            cards={cards}
            overview={overview}
            snapshotFallback={data?.last_snapshot_date}
            onSelectCategory={nav.open}
          />
        </ReportingBoundary>
        {recordAllowed && !overview && recordQuery.isError ? (
          <div className="pt-3">
            <CompactErrorFallback
              message="Couldn't load your safety record; the cards show the outlook alone."
              onRetry={() => void recordQuery.refetch()}
            />
          </div>
        ) : null}
      </div>

      <section aria-labelledby="sms-basics" className={cn(panel, "flex flex-1 flex-col gap-3")}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div className="flex flex-col gap-0.5">
            <h2 id="sms-basics" className="text-lg/6 font-semibold text-label">
              Safety categories
            </h2>
            <p className="text-[13px]/5 text-label-secondary">
              {overview
                ? "Where each category stands against its intervention threshold today, and which way its measure is heading at the scenario on the right. Open one to see what drives it."
                : "Which way each measure is heading over the next 12 months at the scenario on the right. Percentiles depend on other carriers, so they aren’t projected."}
            </p>
          </div>
          {scenarioBar}
        </div>
        {refetchError}
        <ReportingBoundary name="safety-sms-basics" variant="compact">
          <div
            aria-busy={outlook.isUpdating}
            className={cn(
              "grid grid-cols-1 gap-2 transition-opacity sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
              outlook.isUpdating && "opacity-70",
            )}
          >
            {cards.map((card) => (
              <BasicCard
                key={card.key}
                card={card}
                onSelect={card.record ? () => nav.open(card.record!.key) : undefined}
              />
            ))}
          </div>
        </ReportingBoundary>
      </section>

      {overview?.footnote ? (
        <p className="px-3 pt-1 pb-3 text-xs/4 text-label-tertiary">{overview.footnote}</p>
      ) : null}
    </div>
  );
}
