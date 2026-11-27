"use client";

import { useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { SafetySummaryCard, SafetySummaryCardSkeleton } from "@/entities/safety";
import type { DriverEventsSummary, SafetyEventRow } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SegmentedControl } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { QueryFilterError } from "@/shared/ui/query-filters";
import { SectionRouteTabs, type SectionRouteTab } from "@/shared/ui/section-route-tabs";
import { TruncatedText } from "@/shared/ui/truncated-text";

import { useCoachableDriverEvents } from "../hooks/use-driver-coaching";
import { useSafetyEventDialog } from "../hooks/use-safety-event-dialog";
import {
  useCompanyTimeZone,
  useDriverEventsSummary,
  useDriverSafetyEvents,
} from "../hooks/use-safety-events";
import { formatEventDay, formatRate } from "../lib/event-format";
import { DEFAULT_EVENT_PERIOD, EVENT_PERIOD_OPTIONS, type EventPeriod } from "../model/review";
import { CoachEventsDialog } from "./coach-events-dialog";
import { DriverDisciplineCard } from "./driver-discipline-card";
import { DriverTrainingCard } from "./driver-training-card";
import { SafetyEventDialog } from "./safety-event-dialog";
import {
  SAFETY_EVENT_OPTIONAL_COLUMNS,
  getSafetyEventColumns,
  useDefaultHiddenColumns,
} from "./safety-events-table";

const TABLE_ID = "driver-safety-events";

/** The behavior tab's key in the URL, beside the page's own `?tab=events`. */
const BEHAVIOR_PARAM = "event_behavior";

const milesFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * Driver page › Events: the driver's telematics safety events for a period,
 * grouped (same behavior, same truck, 10 minutes), with the summary cards,
 * behavior tabs and the open filter, beside the driver's warnings and charges.
 * Laid out as the page's other tabs (Inspections, Fuel): white panels on the
 * page background, the body beside a rail, each held to the page's height
 * from `lg` — the list scrolls inside its grid. The list is the company queue's grid without the Driver column (every
 * field of a row; Provider, Alerts and Outcome start hidden) under the bar
 * toolbar. A row opens the event in a dialog (`?event=`), so the tab stays
 * where it was.
 */
export function DriverEventsTab({ driverUuid }: { driverUuid: string }) {
  // Its own boundary: the driver page has no segment error.tsx, so a failure
  // here must not take the header and the other tabs with it.
  return (
    <ReportingBoundary name="driver-events-tab" fallbackClassName="m-4">
      <DriverEventsTabContent driverUuid={driverUuid} />
    </ReportingBoundary>
  );
}

function DriverEventsTabContent({ driverUuid }: { driverUuid: string }) {
  const timeZone = useCompanyTimeZone();
  const { driverPageHref, truckPageHref } = useEntityDetailUrlOpeners();
  const { openEvent } = useSafetyEventDialog();
  useDefaultHiddenColumns(TABLE_ID, SAFETY_EVENT_OPTIONAL_COLUMNS);

  const [period, setPeriod] = useState<EventPeriod>(DEFAULT_EVENT_PERIOD);
  const [openOnly, setOpenOnly] = useState(false);

  const summary = useDriverEventsSummary(driverUuid, period);
  const data = summary.data;
  const behaviorTabs = useBehaviorTabs(data);
  const behavior = behaviorTabs.active;
  const list = useDriverSafetyEvents(driverUuid, {
    period,
    behavior,
    status: openOnly ? "open" : undefined,
  });

  // The driver list isn't sorted by column: the server orders it newest first.
  const columns = useMemo(
    () =>
      getSafetyEventColumns({
        timeZone,
        driverHref: driverPageHref,
        truckHref: truckPageHref,
        withDriver: false,
      }).map((column) => ({ ...column, enableSorting: false })),
    [timeZone, driverPageHref, truckPageHref],
  );

  // Nothing arrived at all (a 404 for a pool driver, a 5xx): one message in
  // place of the tab. A part that fails on its own shows its error in place.
  if (summary.isError && list.isError && !data && list.rows.length === 0) {
    return (
      <div className="flex flex-1 flex-col bg-surface p-4">
        <CompactErrorFallback
          message="Couldn't load this driver's safety events."
          onRetry={() => {
            void summary.refetch();
            void list.refetch();
          }}
        />
      </div>
    );
  }

  return (
    <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-1 overflow-y-auto bg-surface-secondary lg:grid-cols-[minmax(0,1fr)_380px] lg:overflow-hidden xl:grid-cols-[minmax(0,1fr)_412px]">
      <div className="flex min-w-0 flex-col gap-1 lg:min-h-0 lg:overflow-y-auto">
        <section className="@container flex shrink-0 flex-col gap-3 bg-surface p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="truncate text-xl/8 font-medium text-label">Safety events</h2>
            <SegmentedControl
              ariaLabel="Period"
              value={period}
              onValueChange={setPeriod}
              options={EVENT_PERIOD_OPTIONS}
            />
          </div>
          {data ? (
            <SummaryCards
              summary={data}
              openOnly={openOnly}
              onToggleOpen={() => setOpenOnly((on) => !on)}
            />
          ) : summary.isError ? (
            <CompactErrorFallback
              message="Couldn't load the summary."
              onRetry={() => void summary.refetch()}
            />
          ) : (
            <SummaryCardsSkeleton />
          )}
        </section>

        {/* No top padding: the table's titled toolbar carries the 12px. From
            `lg` the panel takes the column's remaining height and the grid
            scrolls inside it, as the boards' tables do; under 360px left the
            column scrolls instead. Stacked below `lg`, the tab scrolls whole. */}
        <section className="flex min-w-0 flex-col bg-surface px-3 pb-3 lg:min-h-[360px] lg:flex-1">
          <DataGridTable
            tableId={TABLE_ID}
            autoHeight
            compactLayout
            toolbarVariant="bar"
            flushToolbar
            columns={columns}
            data={list.rows}
            getRowId={(row) => row.uuid}
            isLoading={list.isLoading}
            fetchNextPage={() => void list.fetchNextPage()}
            hasNextPage={Boolean(list.hasNext)}
            isFetchingNextPage={list.isFetchingNextPage}
            onRowClick={(row) => openEvent(row.uuid)}
            renderToolbarLeft={() => (
              <h2 className="truncate text-xl/8 font-medium text-label">
                {openOnly ? "Open events" : "Events"}
              </h2>
            )}
            renderToolbarRight={() => (
              <CoachingActions driverUuid={driverUuid} loadedRows={list.rows} timeZone={timeZone} />
            )}
            renderBeforeBody={
              <>
                {behaviorTabs.tabs.length > 0 ? (
                  <SectionRouteTabs
                    aria-label="Behavior"
                    variant="underline"
                    tabs={behaviorTabs.tabs}
                    activeHref={behaviorTabs.activeHref}
                    // One row that scrolls sideways, never a label broken in two.
                    className="no-scrollbar mb-3 overflow-x-auto pb-px [&>a]:shrink-0 [&>a]:whitespace-nowrap"
                  />
                ) : null}
                <QueryFilterError
                  isError={list.isError}
                  error={list.error}
                  fallback="Couldn't load the events"
                  onRetry={() => void list.refetch()}
                  isRetrying={list.isFetching}
                />
              </>
            }
            emptyState={
              // A failed list says so above the grid; "no events" would be wrong here.
              list.isError ? (
                <></>
              ) : (
                <p className="py-8 text-center text-sm text-label-tertiary">
                  {behavior || openOnly ? "No events match." : "No safety events in this period."}
                </p>
              )
            }
          />
        </section>
      </div>

      <aside className="flex flex-col gap-1 lg:min-h-0 lg:overflow-y-auto">
        <DriverDisciplineCard driverUuid={driverUuid} timeZone={timeZone} />
        <DriverTrainingCard driverUuid={driverUuid} />
      </aside>

      <SafetyEventDialog />
    </div>
  );
}

/**
 * "All" and a tab per behavior of the period (the summary's chips, dismissed
 * events included), each with its count; the active one rides in the URL as
 * `?event_behavior=`, every other param kept. A key the period doesn't have
 * falls back to All once the summary is in.
 */
function useBehaviorTabs(summary: DriverEventsSummary | undefined) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const param = searchParams.get(BEHAVIOR_PARAM);

  return useMemo(() => {
    const behaviors = summary?.behaviors ?? [];
    const active =
      param && (!summary || behaviors.some((item) => item.key === param)) ? param : null;
    const hrefFor = (key: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (key) params.set(BEHAVIOR_PARAM, key);
      else params.delete(BEHAVIOR_PARAM);
      return `${pathname}?${params.toString()}`;
    };
    const tabs: SectionRouteTab[] =
      behaviors.length > 0
        ? [
            {
              href: hrefFor(null),
              label: "All",
              count: behaviors.reduce((sum, item) => sum + item.count, 0),
            },
            ...behaviors.map((item) => ({
              href: hrefFor(item.key),
              label: item.label,
              count: item.count,
            })),
          ]
        : [];
    return { tabs, active, activeHref: hrefFor(active) };
  }, [summary, param, pathname, searchParams]);
}

/**
 * The table toolbar's right side, reviewers only: who coaches the driver by
 * when, and "Coach N events" for every event waiting to be coached (fetched
 * with `status=coachable`, since the list is paged and filtered).
 */
function CoachingActions({
  driverUuid,
  loadedRows,
  timeZone,
}: {
  driverUuid: string;
  loadedRows: readonly SafetyEventRow[];
  timeZone: string | null;
}) {
  const canReview = useCan(PERMISSIONS.SAFETY_EVENT_REVIEW);
  const coachable = useCoachableDriverEvents(driverUuid);
  const [open, setOpen] = useState(false);

  if (!canReview) return null;
  const events = coachable.data?.events ?? [];
  const assignment = coachable.data?.assignment ?? null;
  // The open coaching's coach and due day; the rows' `coaching` until the queue answers.
  const coaching = assignment
    ? {
        assignee: assignment.owner,
        due_on: assignment.due_on,
        overdue: assignment.overdue,
      }
    : loadedRows.find((row) => row.coaching?.status === "assigned")?.coaching;
  if (events.length === 0 && !coaching) return null;

  const coach = coaching?.assignee?.full_name;
  const due = coaching?.due_on ? formatEventDay(coaching.due_on, timeZone) : null;
  const line = coaching
    ? [coach ? `Coaching with ${coach}` : "Coaching", due ? `due ${due}` : null]
        .filter(Boolean)
        .join(", ")
    : null;

  return (
    <div className="flex min-w-0 items-center gap-3">
      {/* Off on a phone: the toolbar row keeps the title, the button and the gear. */}
      {line ? (
        <span className="hidden max-w-80 min-w-0 sm:flex">
          <TruncatedText
            className={cn(
              "text-sm/5",
              coaching?.overdue ? "text-accent-red" : "text-label-secondary",
            )}
          >
            {line}
            {coaching?.overdue ? " · overdue" : null}
          </TruncatedText>
        </span>
      ) : null}
      {events.length > 0 ? (
        <Button
          type="button"
          className="h-9 rounded-[10px] px-4 shadow-none"
          onClick={() => setOpen(true)}
        >
          Coach {events.length} {events.length === 1 ? "event" : "events"}
        </Button>
      ) : null}
      <CoachEventsDialog
        driverUuid={driverUuid}
        events={events}
        timeZone={timeZone}
        open={open}
        onOpenChange={setOpen}
      />
    </div>
  );
}

function SummaryCards({
  summary,
  openOnly,
  onToggleOpen,
}: {
  summary: DriverEventsSummary;
  openOnly: boolean;
  onToggleOpen: () => void;
}) {
  return (
    <div className={SUMMARY_GRID}>
      <SafetySummaryCard
        size="lg"
        label="Events"
        value={summary.events}
        sub={`${summary.dismissed} dismissed · since ${formatDate(summary.period_start)}`}
      />
      <SafetySummaryCard
        size="lg"
        label="Needs action"
        value={summary.needs_action}
        tone={summary.needs_action > 0 ? "warning" : "neutral"}
        sub={`${summary.to_review} to review · ${summary.to_coach} to coach`}
        onClick={onToggleOpen}
        pressed={openOnly}
      />
      <SafetySummaryCard
        size="lg"
        label="Most common"
        value={summary.most_common?.label ?? "—"}
        sub={
          summary.most_common
            ? `${summary.most_common.count} of ${summary.most_common.of} events`
            : undefined
        }
      />
      <SafetySummaryCard
        size="lg"
        label="Per 1,000 miles"
        value={formatRate(summary.per_1000_miles)}
        sub={
          summary.miles !== null && summary.miles !== undefined
            ? `${milesFormatter.format(summary.miles)} ELD miles`
            : "Miles unknown"
        }
      />
      <SafetySummaryCard
        size="lg"
        label="Last event"
        value={summary.last_event ? formatDate(summary.last_event.date) : "—"}
        sub={
          summary.last_event
            ? `${summary.last_event.label} · ${daysAgo(summary.last_event.days_ago)}`
            : undefined
        }
      />
    </div>
  );
}

/** Five cards in a row on a wide body, three, then two — as the Inspections tab's. */
const SUMMARY_GRID = "grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5";

function SummaryCardsSkeleton() {
  return (
    <div className={SUMMARY_GRID}>
      {Array.from({ length: 5 }, (_, index) => (
        <SafetySummaryCardSkeleton key={index} size="lg" />
      ))}
    </div>
  );
}

const daysAgo = (days: number) =>
  days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
