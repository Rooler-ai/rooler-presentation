"use client";

import { SafetyRailCard } from "@/entities/safety";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { POINTS_FORECAST_DAYS, usePointsForecast } from "../hooks/use-board-queries";
import {
  forecastDeltaText,
  forecastItemWhat,
  forecastSummaryText,
  sortForecastItems,
} from "../lib/board-text";
import { formatBoardDay } from "../lib/dates";
import { RailInfoTip } from "./rail-info-tip";

const METHOD_BULLETS = [
  "Points = severity × time weight. Out of service adds 2 to severity.",
  "Time weight: 3 for the first 180 days, 2 up to a year, 1 up to 2 years. After that it leaves SMS.",
  "A code counts once per inspection.",
  "This is the top of FMCSA’s formula, not a percentile or a safety rating.",
];

/**
 * Rail panel "Points coming off in the next 60 days" (`GET
 * /safety/sms/points-forecast`; Figma 6481:122592): one bordered list, a row
 * per violation leaving the window — the day, the code and BASIC, and the
 * points it takes with it in a round red chip. The formula sits in the
 * title's info tooltip; the panel runs down to the page's bottom.
 */
export function PointsForecastRailCard() {
  const { data, isPending, isError } = usePointsForecast();
  const days = data?.days ?? POINTS_FORECAST_DAYS;
  const items = sortForecastItems(data?.items);

  return (
    <SafetyRailCard
      variant="panel"
      title={`Points coming off in the next ${days} days`}
      className="min-h-0 flex-1"
      action={
        <RailInfoTip label="How the points are computed">
          <ul className="flex list-disc flex-col gap-1.5 ps-4">
            {METHOD_BULLETS.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </RailInfoTip>
      }
    >
      {isPending ? (
        <div className="flex flex-col gap-2" aria-hidden>
          <Skeleton className="h-11 w-full rounded-2xl" />
          <Skeleton className="h-11 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <p>Couldn’t load the points forecast.</p>
      ) : (
        <>
          {items.length > 0 ? (
            <ul className="flex min-h-0 flex-col overflow-y-auto rounded-2xl border border-line">
              {items.map((item) => (
                <li
                  key={`${item.violation_uuid}-${item.date}-${item.kind}`}
                  className="flex items-center justify-between gap-3 border-b border-line px-3 py-2 last:border-b-0"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm/5 font-medium text-label">
                      {formatBoardDay(item.date)}
                    </span>
                    <span className="truncate text-xs/4 font-medium text-label-tertiary">
                      {forecastItemWhat(item)}
                    </span>
                  </div>
                  <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-xs font-medium text-accent-red tabular-nums">
                    {forecastDeltaText(item.delta)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {data ? (
            <p className="text-xs/5 text-label-tertiary">{forecastSummaryText(data)}</p>
          ) : null}
        </>
      )}
    </SafetyRailCard>
  );
}
