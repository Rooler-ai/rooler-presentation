"use client";

import { useEffect, useMemo } from "react";

import {
  WEEK_ROW_H,
  WeekDriverStrip,
  WeekTotalsCells,
  layoutDriverEvents,
  useWeekTargets,
  type CalendarEvent,
} from "@/features/calendar";
import {
  WEEK_PANE_REACH_COL,
  WEEK_PANE_TOTALS_COL,
  type WeekEventsCellProps,
} from "@/features/live-board";
import { toCalendarEvent } from "@/widgets/calendar";

import { weekTotals } from "./lib/week-totals";
import { useLiveBoardWeek } from "./live-board-week-provider";

/**
 * One Live Board row's week (Figma 5057:91722): the driver's gross-board
 * items as the calendar's week cards — load number, route, rate · miles ·
 * $/mi in the load's colour; a multi-day item spans its days; overlapping
 * ones stack and the row grows a track per layer — over day cells that open
 * the calendar's "+" menu and new-event popover.
 */
export function LiveBoardWeekCell({ row, days }: WeekEventsCellProps) {
  const { setRowDispatcher, onOpenLoad, ...handlers } = useLiveBoardWeek();
  const driverId = row.primaryDriverId;

  // A card stamped with another truck / trailer than the row's own marks it.
  const events = useMemo(() => {
    const current = {
      truck: row.truckId ? { uuid: row.truckId, truck_number: row.truckNumber } : null,
      trailer: row.trailerId ? { uuid: row.trailerId, trailer_number: row.trailerNumber } : null,
    };
    return row.weekEvents
      .map((event) => toCalendarEvent(event, driverId, current))
      .filter((event): event is CalendarEvent => event !== null);
  }, [row.weekEvents, driverId, row.truckId, row.truckNumber, row.trailerId, row.trailerNumber]);
  const layout = useMemo(() => layoutDriverEvents(events), [events]);
  const totals = useMemo(() => weekTotals(row.weekEvents), [row.weekEvents]);
  // The calendar's targets — null under several companies with none chosen.
  const targets = useWeekTargets();

  // What a new draft / event on this row is filed under (a person, never a team).
  useEffect(() => {
    if (driverId) setRowDispatcher(driverId, row.dispatcherUuid);
  }, [setRowDispatcher, driverId, row.dispatcherUuid]);

  // Past the days, the calendar's Totals and Reach / Balance — scrolled to,
  // not pinned. A row with no driver (a bare load) has no week: blank cells.
  const totalsCells = (
    <div className="flex shrink-0 border-l border-line">
      {driverId ? (
        <WeekTotalsCells
          revenue={totals.revenue}
          miles={totals.miles}
          targets={targets}
          totalsWidth={WEEK_PANE_TOTALS_COL}
          reachWidth={WEEK_PANE_REACH_COL}
        />
      ) : (
        <>
          <div className="shrink-0 border-r border-line" style={{ width: WEEK_PANE_TOTALS_COL }} />
          <div className="shrink-0" style={{ width: WEEK_PANE_REACH_COL }} />
        </>
      )}
    </div>
  );

  // A row with no driver (a bare load) has no week to plan: empty days only.
  if (!driverId) {
    return (
      <div className="flex w-full" style={{ minHeight: WEEK_ROW_H }}>
        <div className="flex min-w-0 flex-1">
          {days.map((day) => (
            <div
              key={day.toISOString()}
              className="flex-1 basis-0 border-l border-line first:border-l-0"
            />
          ))}
        </div>
        {totalsCells}
      </div>
    );
  }

  return (
    <div className="flex w-full">
      <WeekDriverStrip
        className="min-w-0 flex-1"
        driverId={driverId}
        days={days}
        events={events}
        layout={layout}
        // The previous column's cell already ends in a rule.
        leadingRule={false}
        // The days share the pane's width (at least 180px each — see `WeekScroller`).
        dayMinWidth={0}
        onOpenLoad={onOpenLoad}
        {...handlers}
      />
      {totalsCells}
    </div>
  );
}
