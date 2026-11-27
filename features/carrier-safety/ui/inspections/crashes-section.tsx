"use client";

import { useState } from "react";

import type { CarrierCrash } from "@/shared/api/generated/models";
import { IconAlertTriangle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useCarrierCrashesQuery } from "../../hooks";
import { dash, formatAgeMonths, formatCityState, formatCount, formatDate } from "../../lib";
import type { CarrierSectionProps } from "../../model/sections";
import { FmcsaQueryState, HistoricalSection, SectionSkeleton, SourceCaption } from "../common";
import { countTone, crashSeverity, formatHhmm, formatPlate } from "./format";
import {
  DetailGrid,
  DetailHeading,
  EmptyRecords,
  RecordCard,
  RecordPager,
  StateChip,
  StatTiles,
  TonePill,
} from "./record-ui";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type CrashesSectionProps = CarrierSectionProps;

const PAGE_SIZE = 25;

/**
 * §8 crashes. Headline numbers from `summary` (the 24-month window), the
 * current crashes, then older ones in a collapsed "Historical (N)" fold that
 * fetches only once opened.
 */
export function CrashesSection({ dotNumber }: CrashesSectionProps) {
  const [offset, setOffset] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyOffset, setHistoryOffset] = useState(0);

  const current = useCarrierCrashesQuery(dotNumber, {
    period: "current",
    limit: PAGE_SIZE,
    offset,
  });
  const historical = useCarrierCrashesQuery(
    dotNumber,
    { period: "historical", limit: PAGE_SIZE, offset: historyOffset },
    { enabled: historyOpen },
  );

  return (
    <FmcsaQueryState query={current} loading={<SectionSkeleton rows={6} />}>
      {(data) => {
        const { summary } = data;
        return (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <StatTiles
                items={[
                  { label: "Crashes", value: formatCount(summary.crashes) },
                  {
                    label: "Fatal crashes",
                    value: formatCount(summary.fatal_crashes),
                    tone: countTone(summary.fatal_crashes, "danger"),
                  },
                  {
                    label: "Injury crashes",
                    value: formatCount(summary.injury_crashes),
                    tone: countTone(summary.injury_crashes, "warning"),
                  },
                  { label: "Tow-away crashes", value: formatCount(summary.tow_away_crashes) },
                  {
                    label: "Fatalities",
                    value: formatCount(summary.fatalities),
                    tone: countTone(summary.fatalities, "danger"),
                  },
                  {
                    label: "Injuries",
                    value: formatCount(summary.injuries),
                    tone: countTone(summary.injuries, "warning"),
                  },
                ]}
              />
              <p className="text-xs text-label-tertiary">
                Since {formatDate(summary.window_start)} — FMCSA&apos;s 24-month window. Tow-away
                counts every crash with a vehicle towed, whatever its severity.
              </p>
            </div>

            <CrashList
              items={data.items}
              busy={current.isPlaceholderData}
              empty="No crashes reported in the last 24 months."
            />
            <RecordPager
              offset={offset}
              limit={PAGE_SIZE}
              count={data.items.length}
              total={data.total}
              onOffsetChange={setOffset}
              busy={current.isFetching}
            />

            <HistoricalSection count={data.counts.historical} onOpenChange={setHistoryOpen}>
              <FmcsaQueryState
                query={historical}
                compactError
                loading={<SectionSkeleton rows={3} />}
              >
                {(older) => (
                  <div className="flex flex-col gap-2">
                    <CrashList
                      items={older.items}
                      busy={historical.isPlaceholderData}
                      showAge
                      empty="No older crashes."
                    />
                    <RecordPager
                      offset={historyOffset}
                      limit={PAGE_SIZE}
                      count={older.items.length}
                      total={older.total}
                      onOffsetChange={setHistoryOffset}
                      busy={historical.isFetching}
                    />
                  </div>
                )}
              </FmcsaQueryState>
            </HistoricalSection>

            <SourceCaption source={data.source} fetchedAt={data.fetched_at} />
          </div>
        );
      }}
    </FmcsaQueryState>
  );
}

function CrashList({
  items,
  busy,
  showAge = false,
  empty,
}: {
  items: CarrierCrash[];
  busy: boolean;
  showAge?: boolean;
  empty: string;
}) {
  if (items.length === 0) return <EmptyRecords>{empty}</EmptyRecords>;
  return (
    <ul className={cn("flex flex-col gap-2 transition-opacity", busy && "opacity-60")}>
      {items.map((crash) => (
        <li key={crash.crash_id}>
          <RecordCard
            label={`Crash ${crash.crash_id} on ${formatDate(crash.crash_date)}`}
            summary={<CrashSummary crash={crash} showAge={showAge} />}
          >
            <CrashDetail crash={crash} />
          </RecordCard>
        </li>
      ))}
    </ul>
  );
}

function CrashSummary({ crash, showAge }: { crash: CarrierCrash; showAge: boolean }) {
  const severity = crashSeverity(crash);
  const place = [crash.location?.trim(), formatCityState(crash.city, crash.state)]
    .filter((part) => part && part !== "—")
    .join(" · ");
  return (
    <>
      <span className="w-[84px] shrink-0 font-medium text-label tabular-nums">
        {formatDate(crash.crash_date)}
      </span>
      <StateChip state={crash.report_state ?? crash.state} />
      <span className="min-w-0 truncate text-label-secondary">{place || "—"}</span>
      {showAge ? (
        <span className="text-xs text-label-tertiary">{formatAgeMonths(crash.age_months)}</span>
      ) : null}
      {crash.retained_by_rooler ? (
        <TonePill tone="unknown">Kept by Rooler — no longer on FMCSA</TonePill>
      ) : null}
      <span className="ml-auto flex shrink-0 items-center gap-2">
        <span className="font-mono text-xs text-primary">{dash(crash.report_number)}</span>
        <TonePill tone={severity.tone}>{severity.label}</TonePill>
        {crash.tow_away && severity.label !== "Tow-away" ? (
          <TonePill tone="unknown">Tow-away</TonePill>
        ) : null}
      </span>
    </>
  );
}

function CrashDetail({ crash }: { crash: CarrierCrash }) {
  const events = crash.events ?? [];
  return (
    <div className="flex flex-col gap-5">
      <DetailGrid
        items={[
          { label: "Date", value: formatDate(crash.crash_date) },
          { label: "Local time", value: formatHhmm(crash.time) ?? "—" },
          { label: "Report number", value: dash(crash.report_number) },
          { label: "Location", value: dash(crash.location) },
          { label: "City / state", value: formatCityState(crash.city, crash.state) },
          { label: "Reporting agency", value: dash(crash.reporting_agency) },
          { label: "Fatalities", value: formatCount(crash.fatalities) },
          { label: "Injuries", value: formatCount(crash.injuries) },
          { label: "Tow-away", value: dash(crash.tow_away) },
          { label: "Federal recordable", value: dash(crash.federal_recordable) },
          { label: "Hazmat released", value: dash(crash.hazmat_released) },
          { label: "Vehicles involved", value: formatCount(crash.vehicles_involved) },
          { label: "VIN", value: <span className="font-mono text-xs">{dash(crash.vin)}</span> },
          { label: "License", value: formatPlate(crash.license_plate, crash.license_state) },
        ]}
      />
      {events.length > 0 ? (
        <section className="flex flex-col gap-2">
          <DetailHeading icon={<IconAlertTriangle className="size-4" aria-hidden />}>
            Sequence of events
          </DetailHeading>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-label">
            {events.map((event, index) => (
              <li key={`${index}-${event}`}>{event}</li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
