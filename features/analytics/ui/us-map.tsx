"use client";

import { useRef, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { SegmentedControl } from "@/shared/ui";
import { formatMiles, formatMoney } from "@/shared/lib/format";
import { useStateVolumesQuery } from "../hooks/use-analytics";
import type { AnalyticsPeriod, MarketTier, MarketVolumeSide } from "../model/types";
import { US_STATE_PATHS } from "./us-state-paths";
import { ReportErrorFallback } from "./report-error-fallback";

const SIDE_OPTIONS = [
  { value: "pickup", label: "Pickup" },
  { value: "delivery", label: "Delivery" },
] as const;

/**
 * Sequential ramp: one hue, three lightness steps via fill-opacity, driven by
 * the backend's own `market_tier` classification (a state with volume but no
 * recognized tier reads as Low).
 */
const TIER_OPACITY: Record<MarketTier, number> = { low: 0.3, mid: 0.6, high: 1 };
const TIER_LABELS: Record<MarketTier, string> = { low: "Low", mid: "Mid", high: "High" };
const TIERS: readonly MarketTier[] = ["low", "mid", "high"];

export default function USMap({ period }: { period: AnalyticsPeriod }) {
  const [side, setSide] = useState<MarketVolumeSide>("pickup");
  const { data, isPending, isError, error, refetch } = useStateVolumesQuery(period, side);
  const [hovered, setHovered] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const volumes = data ?? [];
  const byState = new Map(volumes.map((v) => [v.state, v]));

  const hoveredState = hovered ? US_STATE_PATHS.find((s) => s.code === hovered) : null;
  const hoveredVolume = hovered ? byState.get(hovered) : null;

  return (
    <Card className="gap-4 h-full rounded-xl">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Market analysis</CardTitle>
          <SegmentedControl
            value={side}
            onValueChange={setSide}
            options={SIDE_OPTIONS}
            ariaLabel="Pickup or delivery volumes"
          />
        </div>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[360px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : (
          <div
            ref={containerRef}
            className="relative flex w-full flex-col items-center gap-3"
            onMouseMove={(e) => {
              const rect = containerRef.current?.getBoundingClientRect();
              if (rect) setCursor({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 959 593"
              className="h-auto max-h-[400px] w-full"
              role="img"
              aria-label={`US map of ${side} volumes by state`}
            >
              {US_STATE_PATHS.map(({ code, d }) => {
                const volume = byState.get(code);
                // A state can carry volume on one side only — the other side
                // paints it "No data".
                const sideData = volume && volume[side].trips > 0 ? volume[side] : null;
                return (
                  <path
                    key={code}
                    d={d}
                    fill={sideData ? "var(--chart-1)" : "var(--surface-secondary)"}
                    fillOpacity={sideData ? TIER_OPACITY[sideData.tier ?? "low"] : 1}
                    stroke="var(--line)"
                    strokeWidth={1}
                    className="cursor-pointer transition-[fill-opacity]"
                    onMouseEnter={() => setHovered(code)}
                    onMouseLeave={() => setHovered(null)}
                  />
                );
              })}
              {/* Paths paint in DOM order, so neighbors drawn later cover a
                  hovered state's stroke — the highlight outline is re-drawn
                  here, above every state. */}
              {hoveredState && (
                <path
                  d={hoveredState.d}
                  fill="none"
                  stroke="var(--label-secondary)"
                  strokeWidth={1.5}
                  className="pointer-events-none"
                />
              )}
            </svg>

            {hoveredState && (
              <div
                className="pointer-events-none absolute z-10 min-w-[10rem] rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-xl"
                style={{ left: cursor.x + 12, top: cursor.y + 12 }}
              >
                <div className="font-medium text-label">{hoveredState.name}</div>
                {hoveredVolume && hoveredVolume[side].trips > 0 ? (
                  <dl className="mt-1 space-y-0.5">
                    {hoveredVolume[side].tier ? (
                      <div className="flex justify-between gap-4">
                        <dt className="text-label-tertiary">Market</dt>
                        <dd className="font-medium text-label">
                          {TIER_LABELS[hoveredVolume[side].tier]}
                        </dd>
                      </div>
                    ) : null}
                    <div className="flex justify-between gap-4">
                      <dt className="text-label-tertiary">Revenue</dt>
                      <dd className="font-mono tabular-nums text-label">
                        {formatMoney(hoveredVolume[side].revenue)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-label-tertiary">Trips</dt>
                      <dd className="font-mono tabular-nums text-label">
                        {hoveredVolume[side].trips}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-label-tertiary">Miles</dt>
                      <dd className="font-mono tabular-nums text-label">
                        {formatMiles(hoveredVolume[side].miles)}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div className="mt-1 text-label-tertiary">No {side} volume this period</div>
                )}
              </div>
            )}

            <div className="flex items-center gap-4 text-xs text-label-secondary">
              {TIERS.map((tier) => (
                <span key={tier} className="flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-[2px] bg-chart-1"
                    style={{ opacity: TIER_OPACITY[tier] }}
                  />
                  {TIER_LABELS[tier]}
                </span>
              ))}
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-[2px] border border-line bg-surface-secondary" />
                No data
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
