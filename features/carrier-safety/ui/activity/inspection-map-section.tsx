"use client";

import { useState } from "react";

import type { CarrierInspectionMapResponse, RecordPeriod } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PillTabs } from "@/shared/ui";
import { IconInfoCircle } from "@/shared/ui/icons";

import { useCarrierInspectionMapQuery } from "../../hooks";
import { formatCount, formatDate, formatPercent } from "../../lib";
import type { CarrierSectionProps } from "../../model/sections";
import { FmcsaQueryState, SectionSkeleton, SourceCaption } from "../common";
import { MAP_POINT_LOOKS, rankStates, type MapPointLook } from "./activity-format";
import { InspectionPointsMap } from "./inspection-points-map";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type InspectionMapSectionProps = CarrierSectionProps;

const PERIODS = [
  { value: "current", label: "Last 24 months" },
  { value: "historical", label: "Older" },
  { value: "all", label: "All" },
] as const satisfies readonly { value: RecordPeriod; label: string }[];

const ALL_LOOKS: ReadonlySet<MapPointLook> = new Set(MAP_POINT_LOOKS.map((l) => l.look));

/** Legend swatches — the same tokens the map layer paints with. */
const LOOK_SWATCH: Record<MapPointLook, string> = {
  clean: "bg-accent-green",
  violations: "bg-accent-orange",
  out_of_service: "bg-accent-red",
  crash_tow_away: "bg-accent-violet",
  crash_injury: "bg-chart-3",
  crash_fatal: "bg-chart-5",
  crash_other: "bg-accent-blue",
};

/** How many states the "By state" ranking lists before it stops. */
const STATE_ROWS = 12;

/**
 * Map (§18): where this carrier gets inspected and crashes — every record as
 * one Mapbox circle layer coloured by outcome / crash severity, a per-state
 * ranking shaded by inspection volume, and the headline numbers from
 * `summary`. FMCSA publishes no coordinates, so every point is approximate
 * (county centre, or state centre when the county is blank) and the section
 * says so.
 */
export function InspectionMapSection({ dotNumber }: InspectionMapSectionProps) {
  const [period, setPeriod] = useState<RecordPeriod>("current");
  const [visible, setVisible] = useState<ReadonlySet<MapPointLook>>(ALL_LOOKS);
  const [showHq, setShowHq] = useState(true);
  const [showMailing, setShowMailing] = useState(false);
  const query = useCarrierInspectionMapQuery(dotNumber, { period, crashes: true });

  const toggle = (look: MapPointLook) =>
    setVisible((prev) => {
      const next = new Set(prev);
      if (next.has(look)) next.delete(look);
      else next.add(look);
      return next;
    });

  return (
    <section className="flex flex-col gap-3">
      <FmcsaQueryState
        query={query}
        loading={<SectionSkeleton rows={8} className="rounded-xl border border-line p-4" />}
      >
        {(data) => (
          <div
            className={cn(
              "overflow-hidden rounded-xl border border-line bg-surface transition-opacity",
              query.isFetching && "opacity-70",
            )}
          >
            <SummaryStrip data={data} />
            <div className="p-3">
              <InspectionPointsMap
                points={data.points}
                visible={visible}
                hq={data.hq}
                mailing={data.mailing}
                showHq={showHq}
                showMailing={showMailing}
                className="h-[460px] w-full"
              />
            </div>
            <div className="flex flex-col gap-3 border-t border-line px-4 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium tracking-wide text-label-tertiary uppercase">
                  Period
                </span>
                <PillTabs
                  items={PERIODS}
                  value={period}
                  onChange={setPeriod}
                  ariaLabel="Map period"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <LegendButton onClick={() => setVisible(ALL_LOOKS)}>Select all</LegendButton>
                <LegendButton onClick={() => setVisible(new Set())}>Clear all</LegendButton>
                <span className="mx-1 h-4 w-px bg-line" aria-hidden />
                {MAP_POINT_LOOKS.map(({ look, label }) => (
                  <LegendChip
                    key={look}
                    label={label}
                    swatch={LOOK_SWATCH[look]}
                    active={visible.has(look)}
                    onClick={() => toggle(look)}
                  />
                ))}
                {data.hq ? (
                  <LegendChip
                    label="HQ"
                    swatch="bg-accent-blue"
                    active={showHq}
                    onClick={() => setShowHq((v) => !v)}
                  />
                ) : null}
                {data.mailing ? (
                  <LegendChip
                    label="Mailing"
                    swatch="bg-accent-blue/50"
                    active={showMailing}
                    onClick={() => setShowMailing((v) => !v)}
                  />
                ) : null}
              </div>
              <MapNotes data={data} />
            </div>
          </div>
        )}
      </FmcsaQueryState>
      {query.data ? <StateRanking data={query.data} /> : null}
    </section>
  );
}

function SummaryStrip({ data }: { data: CarrierInspectionMapResponse }) {
  const { summary } = data;
  const stats = [
    { label: "Inspections", value: formatCount(summary.inspections), tone: "text-label" },
    { label: "Clean rate", value: formatPercent(summary.clean_rate, 0), tone: "text-accent-green" },
    {
      label: "Out of service",
      value: formatCount(summary.out_of_service),
      tone: "text-accent-red",
    },
    { label: "Crashes", value: formatCount(summary.crashes), tone: "text-accent-red" },
  ];
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-4 py-3">
      <dl className="flex flex-wrap divide-x divide-line">
        {stats.map((s) => (
          <div key={s.label} className="px-4 text-center first:pl-0">
            <dd className={cn("text-2xl font-medium tabular-nums", s.tone)}>{s.value}</dd>
            <dt className="text-[11px] tracking-wide text-label-tertiary uppercase">{s.label}</dt>
          </div>
        ))}
      </dl>
      <p className="text-xs text-label-tertiary">
        {data.period === "historical" ? "Before" : "Since"} {formatDate(data.window_start)}
      </p>
    </div>
  );
}

function MapNotes({ data }: { data: CarrierInspectionMapResponse }) {
  return (
    <div className="flex flex-col gap-1 text-xs text-label-tertiary">
      <p className="flex items-start gap-1.5">
        <IconInfoCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          Locations are approximate. FMCSA publishes no coordinates, so each point sits at the
          centre of its county (or of its state when the county is blank).
        </span>
      </p>
      {data.points_truncated ? (
        <p>
          Showing up to {formatCount(data.max_points)} points of each kind — the totals above still
          count every record.
        </p>
      ) : null}
      {data.coverage.unlocated > 0 ? (
        <p>
          {formatCount(data.coverage.unlocated)} records have no usable location and aren&apos;t on
          the map.
        </p>
      ) : null}
      <SourceCaption fetchedAt={data.fetched_at} />
    </div>
  );
}

function StateRanking({ data }: { data: CarrierInspectionMapResponse }) {
  const ranked = rankStates(data.by_state).filter((s) => s.inspections > 0 || (s.crashes ?? 0) > 0);
  if (ranked.length === 0) return null;
  const rows = ranked.slice(0, STATE_ROWS);
  return (
    <div className="rounded-xl border border-line bg-surface">
      <p className="border-b border-line px-4 py-3 text-sm font-medium text-label">
        By state{" "}
        <span className="font-normal text-label-secondary">
          — {formatCount(ranked.length)} state{ranked.length === 1 ? "" : "s"}
          {ranked.length > rows.length ? `, top ${rows.length} shown` : ""}
        </span>
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-label-tertiary">
            <tr className="border-b border-line">
              <th className="px-4 py-2 font-medium">State</th>
              <th className="w-[40%] px-4 py-2 font-medium">Inspections</th>
              <th className="px-4 py-2 text-right font-medium">With violations</th>
              <th className="px-4 py-2 text-right font-medium">Out of service</th>
              <th className="px-4 py-2 text-right font-medium">Crashes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((s) => (
              <tr key={s.state}>
                <td className="px-4 py-2 font-medium text-label">{s.state}</td>
                <td className="px-4 py-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-secondary">
                      <span
                        className="block h-full rounded-full bg-chart-1"
                        style={{ width: `${Math.max(s.shade * 100, 2)}%` }}
                      />
                    </span>
                    <span className="w-12 text-right tabular-nums text-label">
                      {formatCount(s.inspections)}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-2 text-right tabular-nums text-label-secondary">
                  {formatCount(s.with_violations)}
                </td>
                <td className="px-4 py-2 text-right tabular-nums text-label-secondary">
                  {formatCount(s.out_of_service)}
                </td>
                <td className="px-4 py-2 text-right tabular-nums text-label-secondary">
                  {formatCount(s.crashes)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LegendButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-line px-2.5 py-1 text-xs font-medium text-label-secondary hover:bg-surface-secondary"
    >
      {children}
    </button>
  );
}

function LegendChip({
  label,
  swatch,
  active,
  onClick,
}: {
  label: string;
  swatch: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs transition-opacity hover:bg-surface-secondary",
        active ? "text-label" : "text-label-tertiary opacity-60",
      )}
    >
      <span className={cn("size-2 rounded-full", swatch)} aria-hidden />
      {label}
    </button>
  );
}
