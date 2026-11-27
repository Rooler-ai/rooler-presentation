"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import type {
  CarrierViolationCategoriesResponse,
  ViolationCategory,
} from "@/shared/api/generated/models";
import { PillTabs } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";
import { cn } from "@/shared/lib/cn";

import { useCarrierViolationCategoriesQuery } from "../../hooks";
import { formatCount, formatDate, formatPercent } from "../../lib";
import type { CarrierSectionProps } from "../../model/sections";
import { BackendNote, FmcsaQueryState, SectionSkeleton, SourceCaption } from "../common";
import {
  CATEGORY_RANGES,
  categoryChartRows,
  categoryColors,
  categoryRangeParams,
  type CategoryRange,
} from "./format";
import { EmptyRecords, RecordCard } from "./record-ui";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type ViolationCategoriesSectionProps = CarrierSectionProps;

/**
 * §14 violation categories: the 11 regulation buckets (largest first) as a
 * stacked monthly chart with toggleable legend chips, then each bucket with
 * its most-cited codes. Defaults to everything FMCSA publishes (`period=all`).
 */
export function ViolationCategoriesSection({ dotNumber }: ViolationCategoriesSectionProps) {
  const [range, setRange] = useState<CategoryRange>("all");
  // `since` is a calendar day — recomputing it only when the range changes keeps the query key stable.
  const params = useMemo(() => categoryRangeParams(range), [range]);
  const query = useCarrierViolationCategoriesQuery(dotNumber, params);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium tracking-wide text-label-secondary uppercase">
          Period
        </span>
        <PillTabs
          items={CATEGORY_RANGES}
          value={range}
          onChange={setRange}
          ariaLabel="Violation categories period"
        />
      </div>
      <FmcsaQueryState query={query} loading={<SectionSkeleton rows={5} />}>
        {(data) => <CategoriesBody data={data} />}
      </FmcsaQueryState>
    </div>
  );
}

function CategoriesBody({ data }: { data: CarrierViolationCategoriesResponse }) {
  if (data.total_violations === 0) {
    return <EmptyRecords>No violations recorded for this period.</EmptyRecords>;
  }
  const colors = categoryColors(data.categories);
  return (
    <>
      <p className="text-xs text-label-secondary">
        {formatCount(data.total_violations)} violations on {formatCount(data.inspections_scanned)}{" "}
        inspections
        {data.since ? ` since ${formatDate(data.since)}` : null}
      </p>
      {data.truncated ? (
        <p className="text-xs text-label-tertiary">
          Only the newest {formatCount(data.inspections_scanned)} of{" "}
          {formatCount(data.inspections_with_violations)} inspections with violations were read —
          these totals are a floor.
        </p>
      ) : null}
      <CategoryChart data={data} colors={colors} />
      <CategoryList categories={data.categories} total={data.total_violations} colors={colors} />
      <BackendNote note={data.rule} />
      <SourceCaption source={data.source} fetchedAt={data.fetched_at} />
    </>
  );
}

function CategoryChart({
  data,
  colors,
}: {
  data: CarrierViolationCategoriesResponse;
  colors: Record<string, string>;
}) {
  const categories = data.categories.filter((category) => category.total > 0);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());

  const keys = categories.map((category) => category.key);
  const rows = useMemo(
    () =>
      categoryChartRows(
        data.months,
        data.categories.map((category) => category.key),
      ),
    [data.months, data.categories],
  );
  const config = Object.fromEntries(
    data.categories.map((category) => [
      category.key,
      { label: category.label, color: colors[category.key] },
    ]),
  ) satisfies ChartConfig;
  const visible = categories.filter((category) => !hidden.has(category.key));

  const toggle = (key: string) =>
    setHidden((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <h3 className="text-sm font-semibold text-label">Violation categories by month</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-label-secondary">No monthly breakdown for this period.</p>
      ) : (
        <ChartContainer config={config} className="aspect-auto h-[260px] w-full">
          <BarChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={16}
            />
            <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
            <ChartTooltip
              cursor={{ fill: "var(--color-line)", opacity: 0.4 }}
              content={<MonthTooltip config={config} />}
            />
            {visible.map((category) => (
              <Bar
                key={category.key}
                dataKey={category.key}
                stackId="violations"
                fill={`var(--color-${category.key})`}
                maxBarSize={28}
              />
            ))}
          </BarChart>
        </ChartContainer>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={hidden.size === 0}
          onClick={() => setHidden(new Set())}
        >
          Select all
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={hidden.size === keys.length}
          onClick={() => setHidden(new Set(keys))}
        >
          Clear all
        </Button>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden />
        {categories.map((category) => {
          const on = !hidden.has(category.key);
          return (
            <button
              key={category.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(category.key)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full border border-line px-2.5 text-xs transition-opacity",
                on
                  ? "bg-surface text-label"
                  : "bg-surface-secondary text-label-tertiary opacity-60",
              )}
            >
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: colors[category.key] }}
                aria-hidden
              />
              {category.label}
              <span className="font-semibold tabular-nums">{formatCount(category.total)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MonthTooltip({
  active,
  payload,
  label,
  config,
}: {
  active?: boolean;
  payload?: { dataKey?: string | number; value?: number }[];
  label?: string | number;
  config: ChartConfig;
}) {
  if (!active || !payload?.length) return null;
  const entries = payload
    .filter((entry) => typeof entry.value === "number" && entry.value > 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const total = entries.reduce((sum, entry) => sum + (entry.value ?? 0), 0);
  return (
    <div className="flex min-w-[180px] flex-col gap-1 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md">
      <div className="flex items-center justify-between gap-3 font-medium text-label">
        <span>{label}</span>
        <span className="tabular-nums">{formatCount(total)}</span>
      </div>
      {entries.map((entry) => {
        const key = String(entry.dataKey);
        return (
          <div key={key} className="flex items-center gap-2 text-label-secondary">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: `var(--color-${key})` }}
              aria-hidden
            />
            <span className="flex-1">{config[key]?.label ?? key}</span>
            <span className="font-medium text-label tabular-nums">{formatCount(entry.value)}</span>
          </div>
        );
      })}
    </div>
  );
}

function CategoryList({
  categories,
  total,
  colors,
}: {
  categories: ViolationCategory[];
  total: number;
  colors: Record<string, string>;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {categories.map((category) => {
        const codes = category.top_codes ?? [];
        return (
          <li key={category.key}>
            <RecordCard
              label={`${category.label}: ${formatCount(category.total)} violations`}
              summary={
                <>
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: colors[category.key] }}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-label">
                    {category.label}
                  </span>
                  <span className="text-xs text-label-tertiary tabular-nums">
                    {total > 0 ? formatPercent((category.total / total) * 100) : "—"}
                  </span>
                  <span className="w-14 text-right font-semibold text-label tabular-nums">
                    {formatCount(category.total)}
                  </span>
                </>
              }
            >
              {codes.length === 0 ? (
                <p className="text-sm text-label-secondary">No violations in this category.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-[11px] tracking-wide text-label-tertiary uppercase">
                      <th className="py-1.5 pr-3 font-normal">Code</th>
                      <th className="py-1.5 pr-3 font-normal">Description</th>
                      <th className="py-1.5 text-right font-normal">Count</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {codes.map((code) => (
                      <tr key={code.code}>
                        <td className="py-1.5 pr-3 font-mono text-xs whitespace-nowrap text-label">
                          {code.code}
                        </td>
                        <td className="py-1.5 pr-3 text-label-secondary">
                          {code.description?.trim() || "—"}
                        </td>
                        <td className="py-1.5 text-right font-medium text-label tabular-nums">
                          {formatCount(code.count)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </RecordCard>
          </li>
        );
      })}
    </ul>
  );
}
