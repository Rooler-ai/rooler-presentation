"use client";

import { useState } from "react";

import type {
  CarrierInspection,
  CarriersGetCarrierInspectionsParams,
  InspectionSort,
} from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { SearchField } from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { cn } from "@/shared/lib/cn";

import { useCarrierInspectionsQuery } from "../../hooks";
import { formatAgeMonths, formatCount, formatDate } from "../../lib";
import type { CarrierSectionProps } from "../../model/sections";
import { FmcsaQueryState, HistoricalSection, SectionSkeleton, SourceCaption } from "../common";
import { levelLabel, levelRoman, outOfServicePill, violationsPill } from "./format";
import { InspectionDetail } from "./inspection-detail";
import { EmptyRecords, RecordCard, RecordPager, StateChip, TonePill } from "./record-ui";
import { usePagedOffset } from "./use-paged-offset";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type InspectionsSectionProps = CarrierSectionProps;

const ALL_LEVELS = "all";
const LEVELS = ["1", "2", "3", "4", "5", "6"] as const;
const PAGE_SIZES = [10, 25, 50, 100] as const;
const SORTS: readonly { value: InspectionSort; label: string }[] = [
  { value: "date_desc", label: "Newest first" },
  { value: "date_asc", label: "Oldest first" },
  { value: "violations_desc", label: "Most violations" },
  { value: "oos_desc", label: "Most out-of-service" },
];

type InspectionFilters = Omit<CarriersGetCarrierInspectionsParams, "period" | "offset">;

/**
 * §7 inspections. The last 24 months first (FMCSA's SMS window); older ones
 * in a collapsed "Historical (N)" fold that fetches only once opened, with the
 * same filters. Rows expand into the report: vehicles, violations with their
 * SMS scoring, and Rooler's estimate of the inspection's SMS impact.
 */
export function InspectionsSection({ dotNumber }: InspectionsSectionProps) {
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 350);
  const [level, setLevel] = useState<string>(ALL_LEVELS);
  const [sort, setSort] = useState<InspectionSort>("date_desc");
  const [limit, setLimit] = useState<number>(25);
  const [historyOpen, setHistoryOpen] = useState(false);

  const filters: InspectionFilters = {
    q: q || undefined,
    level: level === ALL_LEVELS ? undefined : [level],
    sort,
    limit,
  };
  const filterKey = JSON.stringify(filters);
  const [offset, setOffset] = usePagedOffset(filterKey);
  const [historyOffset, setHistoryOffset] = usePagedOffset(filterKey);

  const current = useCarrierInspectionsQuery(dotNumber, {
    ...filters,
    period: "current",
    offset,
  });
  const historical = useCarrierInspectionsQuery(
    dotNumber,
    { ...filters, period: "historical", offset: historyOffset },
    { enabled: historyOpen },
  );
  const filtered = Boolean(filters.q) || level !== ALL_LEVELS;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search report #, state, location, shipper, violation code…"
          aria-label="Search inspections"
          className="min-w-[220px] flex-1"
        />
        <Select value={level} onValueChange={setLevel}>
          <SelectTrigger className="w-[150px]" aria-label="Inspection level">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_LEVELS}>All levels</SelectItem>
            {LEVELS.map((value) => (
              <SelectItem key={value} value={value}>
                Level {levelRoman(Number(value))}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={String(limit)} onValueChange={(value) => setLimit(Number(value))}>
          <SelectTrigger className="w-[110px]" aria-label="Page size">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size} / page
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(value) => setSort(value as InspectionSort)}>
          <SelectTrigger className="w-[170px]" aria-label="Sort inspections">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORTS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <FmcsaQueryState query={current} loading={<SectionSkeleton rows={6} />}>
        {(data) => (
          <>
            <p className="text-xs text-label-secondary">
              {formatCount(data.summary.inspections)} inspections since{" "}
              {formatDate(data.summary.window_start)} (FMCSA&apos;s 24-month window)
              {filtered ? ` · ${formatCount(data.total)} match` : null}
            </p>
            {data.search_truncated ? (
              <p className="text-xs text-label-tertiary">
                A violation-code search reads only the newest inspections with violations — older
                matches may be missing.
              </p>
            ) : null}

            <InspectionList
              items={data.items}
              busy={current.isPlaceholderData}
              empty={
                filtered
                  ? "No inspections in the last 24 months match these filters."
                  : "No inspections in the last 24 months."
              }
            />
            <RecordPager
              offset={offset}
              limit={limit}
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
                    <InspectionList
                      items={older.items}
                      busy={historical.isPlaceholderData}
                      showAge
                      empty="No older inspections match these filters."
                    />
                    <RecordPager
                      offset={historyOffset}
                      limit={limit}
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
          </>
        )}
      </FmcsaQueryState>
    </div>
  );
}

function InspectionList({
  items,
  busy,
  showAge = false,
  empty,
}: {
  items: CarrierInspection[];
  busy: boolean;
  showAge?: boolean;
  empty: string;
}) {
  if (items.length === 0) return <EmptyRecords>{empty}</EmptyRecords>;
  return (
    <ul className={cn("flex flex-col gap-2 transition-opacity", busy && "opacity-60")}>
      {items.map((inspection) => (
        <li key={inspection.inspection_id}>
          <RecordCard
            label={`Inspection ${inspection.inspection_id} on ${formatDate(inspection.inspection_date)}`}
            summary={<InspectionSummary inspection={inspection} showAge={showAge} />}
          >
            <InspectionDetail inspection={inspection} />
          </RecordCard>
        </li>
      ))}
    </ul>
  );
}

function InspectionSummary({
  inspection,
  showAge,
}: {
  inspection: CarrierInspection;
  showAge: boolean;
}) {
  const violations = violationsPill(inspection.violations_total);
  const oos = outOfServicePill(inspection.out_of_service_total);
  return (
    <>
      <span className="w-[84px] shrink-0 font-medium text-label tabular-nums">
        {formatDate(inspection.inspection_date)}
      </span>
      <StateChip state={inspection.report_state} />
      <span className="min-w-0 truncate text-label-secondary">
        {levelLabel(inspection.level, inspection.level_name)}
      </span>
      {showAge ? (
        <span className="text-xs text-label-tertiary">
          {formatAgeMonths(inspection.age_months)}
        </span>
      ) : null}
      {inspection.retained_by_rooler ? (
        <TonePill tone="unknown">Kept by Rooler — no longer on FMCSA</TonePill>
      ) : null}
      <span className="ml-auto flex shrink-0 items-center gap-2">
        <span className="font-mono text-xs text-primary">#{inspection.inspection_id}</span>
        <TonePill tone={violations.tone}>{violations.text}</TonePill>
        {inspection.violations_total === 0 && inspection.out_of_service_total === 0 ? null : (
          <TonePill tone={oos.tone}>{oos.text}</TonePill>
        )}
      </span>
    </>
  );
}
