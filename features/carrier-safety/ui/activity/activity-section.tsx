"use client";

import { useState } from "react";

import type {
  ActivityCategory,
  ActivityEvent,
  CarrierActivityResponse,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PillTabs } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Switch } from "@/shared/ui/components/switch";
import { IconChevronLeft, IconChevronRight, IconClockRewind, IconEye } from "@/shared/ui/icons";

import { useCarrierActivityQuery } from "../../hooks";
import { formatCount, formatDate } from "../../lib";
import type { CarrierSectionProps } from "../../model/sections";
import { BackendNote, FmcsaQueryState, SourceCaption } from "../common";
import { activityChangeLine, activityChips, pageRangeLabel, severityTone } from "./activity-format";
import { CarrierWatchButton } from "./carrier-watch-button";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type ActivitySectionProps = CarrierSectionProps;

const PAGE_SIZE = 50;

/**
 * Activity (§16): one timeline of everything that changed — authority,
 * insurance, fleet / ops, contact / identity and safety — with `counts` chips,
 * severity-coloured dots and pills, a DETECTED badge on rows our sync saw
 * (rather than FMCSA dated), and numeric changes as "310 → 95 ▼ −215". When
 * the archive doesn't follow this carrier (`tracked: false`) it offers
 * "Watch this carrier" (§12) — recorded changes only start from a watch.
 * The §12 change log is not drawn separately: its rows are already in this
 * feed (`source: "rooler_change_log"`), which the handoff prefers.
 */
export function ActivitySection({ dotNumber, profile }: ActivitySectionProps) {
  const [category, setCategory] = useState<ActivityCategory>("all");
  const [includeInspections, setIncludeInspections] = useState(false);
  const [offset, setOffset] = useState(0);

  const query = useCarrierActivityQuery(dotNumber, {
    category: category === "all" ? undefined : [category],
    include_inspections: includeInspections,
    limit: PAGE_SIZE,
    offset,
  });

  const pickCategory = (next: ActivityCategory) => {
    setCategory(next);
    setOffset(0);
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-label-secondary uppercase">
            <IconClockRewind className="size-4" aria-hidden />
            Event timeline
          </h3>
          <label className="flex items-center gap-2 text-xs text-label-secondary">
            <Switch
              checked={includeInspections}
              onCheckedChange={(on) => {
                setIncludeInspections(on);
                setOffset(0);
              }}
              size="sm"
            />
            Include every inspection
          </label>
        </header>
        <FmcsaQueryState query={query} className="m-4">
          {(data) => (
            <ActivityBody
              data={data}
              category={category}
              onCategory={pickCategory}
              offset={offset}
              onOffset={setOffset}
              includeInspections={includeInspections}
              isFetching={query.isFetching}
            />
          )}
        </FmcsaQueryState>
      </div>

      {query.data && !query.data.tracked ? (
        <WatchOffer dotNumber={dotNumber} legalName={profile?.profile.legal_name ?? null} />
      ) : null}
    </section>
  );
}

interface ActivityBodyProps {
  data: CarrierActivityResponse;
  category: ActivityCategory;
  onCategory: (next: ActivityCategory) => void;
  offset: number;
  onOffset: (next: number) => void;
  includeInspections: boolean;
  isFetching: boolean;
}

function ActivityBody({
  data,
  category,
  onCategory,
  offset,
  onOffset,
  includeInspections,
  isFetching,
}: ActivityBodyProps) {
  const chips = activityChips(data.counts, category);
  const hasDetected = data.items.some((e) => e.date_kind === "detected");
  const unavailable = data.sources_unavailable ?? [];

  return (
    <>
      <div className="overflow-x-auto border-b border-line px-4 py-2.5">
        <PillTabs
          items={chips.map((c) => ({ value: c.value, label: c.label, count: c.count }))}
          value={category}
          onChange={onCategory}
          ariaLabel="Activity category"
        />
      </div>

      {data.items.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-label-secondary">
          {category === "all"
            ? "No activity on record for this carrier."
            : "Nothing in this category."}
          {!includeInspections && (category === "all" || category === "safety")
            ? " Clean inspections are hidden — turn on “Include every inspection” to see them."
            : null}
        </p>
      ) : (
        <ol
          className={cn("px-4 py-3 transition-opacity", isFetching && "opacity-60")}
          aria-busy={isFetching}
        >
          {data.items.map((event, index) => (
            <ActivityRow key={event.id} event={event} last={index === data.items.length - 1} />
          ))}
        </ol>
      )}

      {data.total > data.limit || offset > 0 ? (
        <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs text-label-secondary">
          <span>{pageRangeLabel(offset, data.items.length, data.total)}</span>
          <div className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Newer events"
              disabled={offset === 0 || isFetching}
              onClick={() => onOffset(Math.max(0, offset - data.limit))}
            >
              <IconChevronLeft className="size-4" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Older events"
              disabled={offset + data.items.length >= data.total || isFetching}
              onClick={() => onOffset(offset + data.limit)}
            >
              <IconChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
      ) : null}

      <footer className="flex flex-col gap-1.5 border-t border-line px-4 py-3">
        {hasDetected ? (
          <p className="text-xs text-label-tertiary">
            <DetectedBadge /> marks when Rooler&apos;s daily sync saw an FMCSA change — the change
            itself may have happened earlier.
          </p>
        ) : null}
        <BackendNote note={data.history_note} />
        {data.tracked && data.baseline_at ? (
          <p className="text-xs text-label-tertiary">
            Changes recorded since {formatDate(data.baseline_at)}.
          </p>
        ) : null}
        {data.truncated ? (
          <p className="text-xs text-label-tertiary">
            Some sources hit their row limit — the oldest events may be missing.
          </p>
        ) : null}
        {unavailable.length > 0 ? (
          <p className="text-xs text-accent-orange">
            FMCSA didn&apos;t answer for {unavailable.join(", ")} — those events are missing. Try
            again later.
          </p>
        ) : null}
        {(data.suppressed_flapping ?? 0) > 0 ? (
          <p className="text-xs text-label-tertiary">
            {formatCount(data.suppressed_flapping)} back-and-forth change
            {data.suppressed_flapping === 1 ? "" : "s"} left out as noise.
          </p>
        ) : null}
        <SourceCaption fetchedAt={data.fetched_at} />
      </footer>
    </>
  );
}

function ActivityRow({ event, last }: { event: ActivityEvent; last: boolean }) {
  const tone = severityTone(event.severity);
  const effective =
    event.effective_date && event.effective_date !== event.date ? event.effective_date : null;
  return (
    <li className="relative flex gap-4 pb-5 last:pb-1">
      {!last ? (
        <span className="absolute top-3 bottom-0 left-[5px] w-px bg-line" aria-hidden />
      ) : null}
      <span
        className={cn("relative mt-1.5 size-[11px] shrink-0 rounded-full", tone.dot)}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-label-secondary">
          <time dateTime={event.date ?? undefined}>{formatDate(event.date)}</time>
          {event.date_kind === "detected" ? <DetectedBadge /> : null}
          {effective ? <span>Effective {formatDate(effective)}</span> : null}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-label">{event.title}</span>
          {event.status_label ? (
            <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-medium", tone.pill)}>
              {event.status_label}
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 text-xs break-words text-label-secondary">
          {activityChangeLine(event)}
        </p>
      </div>
    </li>
  );
}

function DetectedBadge() {
  return (
    <span className="inline-flex rounded-md border border-line bg-surface-secondary px-1.5 py-px text-[10px] font-semibold tracking-wide text-label-secondary uppercase">
      Detected
    </span>
  );
}

function WatchOffer({ dotNumber, legalName }: { dotNumber: string; legalName: string | null }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-secondary px-4 py-3">
      <p className="flex min-w-0 items-start gap-2 text-sm text-label-secondary">
        <IconEye className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <span className="font-medium text-label">Watch this carrier</span> to record fleet,
          contact and identity changes from today on and get alerted when they happen.
        </span>
      </p>
      <CarrierWatchButton dotNumber={dotNumber} legalName={legalName} />
    </div>
  );
}
