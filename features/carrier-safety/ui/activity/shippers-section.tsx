"use client";

import { useMemo, useState } from "react";

import type {
  CarrierShipper,
  CarrierShippersResponse,
  RecordPeriod,
} from "@/shared/api/generated/models";
import { PillTabs } from "@/shared/ui";

import { useCarrierShippersQuery } from "../../hooks";
import { DASH, formatCount, formatDate, formatPercent } from "../../lib";
import type { CarrierSectionProps } from "../../model/sections";
import { FmcsaQueryState, SourceCaption } from "../common";
import { bubbleExtent, packBubbles, shipperInitial } from "./activity-format";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type ShippersSectionProps = CarrierSectionProps;

const PERIODS = [
  { value: "all", label: "All time" },
  { value: "current", label: "Last 24 months" },
] as const satisfies readonly { value: RecordPeriod; label: string }[];

/** How many shippers get a bubble; the ranked list below shows every row returned. */
const BUBBLES = 40;

/** Bubble fills cycle through the chart palette (tokens; Recharts-free SVG). */
const BUBBLE_FILLS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--accent-blue)",
  "var(--accent-violet)",
  "var(--accent-orange)",
];

/**
 * Shippers (§19): who this carrier hauls for, from the shipper names on its
 * roadside inspections — a packed bubble chart sized by inspections, then the
 * ranked list. Names arrive cleaned and merged; junk values and the carrier's
 * own name are dropped and counted in `totals`.
 */
export function ShippersSection({ dotNumber }: ShippersSectionProps) {
  const [period, setPeriod] = useState<RecordPeriod>("all");
  const query = useCarrierShippersQuery(dotNumber, { period });

  return (
    <section className="flex flex-col gap-3">
      <div className="flex justify-end">
        <PillTabs items={PERIODS} value={period} onChange={setPeriod} ariaLabel="Shippers period" />
      </div>
      <FmcsaQueryState query={query}>{(data) => <ShippersBody data={data} />}</FmcsaQueryState>
    </section>
  );
}

function ShippersBody({ data }: { data: CarrierShippersResponse }) {
  const { totals, items } = data;
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface px-6 py-10 text-center text-sm text-label-secondary">
        No shipper names on this carrier&apos;s inspections
        {totals.inspections > 0 ? ` (${formatCount(totals.inspections)} inspections checked)` : ""}.
      </div>
    );
  }

  return (
    <>
      <div className="rounded-xl border border-line bg-surface p-4">
        <p className="text-sm">
          <span className="font-medium text-label">Top shippers</span>{" "}
          <span className="text-label-secondary">
            — top {formatCount(Math.min(BUBBLES, items.length))} of {formatCount(totals.shippers)}{" "}
            shippers across {formatCount(totals.with_shipper)} inspections
          </span>
        </p>
        <ShipperBubbles items={items.slice(0, BUBBLES)} />
        <p className="mt-2 text-xs text-label-tertiary">
          {formatCount(totals.inspections)} inspections in the period ·{" "}
          {formatCount(totals.with_shipper_name)} named a shipper · {formatCount(totals.junk)}{" "}
          placeholder values (N/A, CARRIER…) and {formatCount(totals.own_name)} naming the carrier
          itself left out.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs text-label-tertiary">
            <tr className="border-b border-line">
              <th className="px-4 py-2 font-medium">Shipper</th>
              <th className="px-4 py-2 text-right font-medium">Inspections</th>
              <th className="px-4 py-2 text-right font-medium">Share</th>
              <th className="px-4 py-2 font-medium">States</th>
              <th className="px-4 py-2 font-medium">First seen</th>
              <th className="px-4 py-2 font-medium">Last seen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((shipper) => (
              <ShipperRow key={shipper.key} shipper={shipper} />
            ))}
          </tbody>
        </table>
      </div>
      <SourceCaption fetchedAt={data.fetched_at} />
    </>
  );
}

function ShipperRow({ shipper }: { shipper: CarrierShipper }) {
  const otherSpellings = shipper.variants.filter((v) => v !== shipper.name);
  return (
    <tr>
      <td className="px-4 py-2">
        <p className="font-medium text-label">{shipper.name}</p>
        {otherSpellings.length > 0 ? (
          <p className="truncate text-xs text-label-tertiary" title={otherSpellings.join(", ")}>
            Also as {otherSpellings.slice(0, 3).join(", ")}
            {otherSpellings.length > 3 ? ` +${otherSpellings.length - 3}` : ""}
          </p>
        ) : null}
      </td>
      <td className="px-4 py-2 text-right tabular-nums text-label">
        {formatCount(shipper.inspections)}
      </td>
      <td className="px-4 py-2 text-right tabular-nums text-label-secondary">
        {formatPercent(shipper.share)}
      </td>
      <td className="px-4 py-2 text-label-secondary">
        {shipper.states.length ? shipper.states.slice(0, 5).join(", ") : DASH}
        {shipper.states.length > 5 ? ` +${shipper.states.length - 5}` : ""}
      </td>
      <td className="px-4 py-2 text-label-secondary">{formatDate(shipper.first_seen)}</td>
      <td className="px-4 py-2 text-label-secondary">{formatDate(shipper.last_seen)}</td>
    </tr>
  );
}

const VIEW_W = 1000;
const VIEW_H = 520;

function ShipperBubbles({ items }: { items: CarrierShipper[] }) {
  const [hovered, setHovered] = useState<number | null>(null);

  const layout = useMemo(() => {
    const bubbles = packBubbles(items.map((s) => s.inspections));
    const extent = bubbleExtent(bubbles);
    const scale = Math.min(VIEW_W / extent.width, VIEW_H / extent.height);
    const offsetX = (VIEW_W - extent.width * scale) / 2;
    const offsetY = (VIEW_H - extent.height * scale) / 2;
    return bubbles.map((b) => ({
      cx: (b.x - extent.minX) * scale + offsetX,
      cy: (b.y - extent.minY) * scale + offsetY,
      r: b.r * scale,
    }));
  }, [items]);

  const hoveredShipper = hovered !== null ? items[hovered] : null;
  const hoveredBubble = hovered !== null ? layout[hovered] : null;

  return (
    <div className="relative mt-3">
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="h-auto w-full"
        role="img"
        aria-label="Top shippers, bubbles sized by inspections"
      >
        {items.map((shipper, i) => {
          const bubble = layout[i];
          if (!bubble || bubble.r <= 0) return null;
          const showName = bubble.r > 48;
          return (
            <g
              key={shipper.key}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered((h) => (h === i ? null : h))}
              className="cursor-default"
            >
              <circle
                cx={bubble.cx}
                cy={bubble.cy}
                r={Math.max(bubble.r - 1, 0.5)}
                fill={BUBBLE_FILLS[i % BUBBLE_FILLS.length]}
                fillOpacity={hovered === null || hovered === i ? 0.9 : 0.45}
                stroke="var(--surface)"
                strokeWidth={2}
                className="transition-[fill-opacity]"
              />
              <text
                x={bubble.cx}
                y={bubble.cy}
                textAnchor="middle"
                dominantBaseline="central"
                // Static white on every chart fill, both themes (as the fleet-map pins).
                fill="white"
                className="pointer-events-none font-semibold select-none"
                fontSize={showName ? Math.min(bubble.r / 4, 22) : Math.max(bubble.r * 0.8, 9)}
              >
                {showName
                  ? truncate(shipper.name, Math.floor(bubble.r / 7))
                  : shipperInitial(shipper.name)}
              </text>
            </g>
          );
        })}
      </svg>
      {hoveredShipper && hoveredBubble ? (
        <div
          className="pointer-events-none absolute z-10 min-w-[10rem] -translate-x-1/2 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-xl"
          style={{
            left: `${(hoveredBubble.cx / VIEW_W) * 100}%`,
            top: `${((hoveredBubble.cy + hoveredBubble.r) / VIEW_H) * 100}%`,
          }}
        >
          <p className="font-medium text-label">{hoveredShipper.name}</p>
          <p className="text-label-secondary">
            {formatCount(hoveredShipper.inspections)} inspection
            {hoveredShipper.inspections === 1 ? "" : "s"} ({formatPercent(hoveredShipper.share)})
          </p>
        </div>
      ) : null}
    </div>
  );
}

const truncate = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, Math.max(max - 1, 1))}…`;
