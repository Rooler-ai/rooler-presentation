"use client";

import type { CSSProperties, MouseEvent } from "react";
import { isSameDay } from "date-fns";

import { cn } from "@/shared/lib/cn";

import { calculateEventSpan, type DriverEventLayout } from "../../lib/week-view-math";
import type { CalendarEvent } from "../../model/types";
import { DayCreateCell } from "./day-create-cell";
import { WeekEventCard } from "./week-event-card";

/* Figma 4984:78894. One track of event cards is one 70px row; a driver whose
   events overlap gets a track per layer. */
export const WEEK_ROW_H = 70;
/** The narrowest a day column gets in the calendar before its strip scrolls. */
export const WEEK_DAY_MIN = 180;

/** A driver row's height: one track per layer of overlapping events, never less than one. */
export const weekStripHeight = (layout: DriverEventLayout): number =>
  Math.max(1, layout.trackCount) * WEEK_ROW_H;

export interface WeekDriverStripProps {
  driverId: string;
  /** The week's days, Monday first. */
  days: Date[];
  /** This row's events, laid out by `layoutDriverEvents`. */
  events: CalendarEvent[];
  layout: DriverEventLayout;
  /**
   * Cards sit over the row's top rule (their own accent rule replaces it), so
   * a row below another starts its card layer one pixel up.
   */
  overlapTopRule?: boolean;
  /**
   * The rule left of Monday. The calendar draws it (its Drivers column has no
   * right border); a host whose previous cell already ends in a rule drops it.
   */
  leadingRule?: boolean;
  /** Each day's min width; `0` lets the days share whatever width the host gives the strip. */
  dayMinWidth?: number;
  /** An event from outside the week is pinned to its first day instead of hidden. */
  isSearchMode?: boolean;
  onEventSelect: (event: CalendarEvent, position: { x: number; y: number }) => void;
  onEventCreate: (startTime: Date, driverId?: string, position?: { x: number; y: number }) => void;
  onDraftCreate?: (startTime: Date, driverId: string, rate: number, miles: number) => void;
  onEventTypeCreate?: (startTime: Date, driverId: string, eventType: string) => void;
  onOpenLoad?: (loadId: string) => void;
  className?: string;
}

/**
 * One driver's week (Figma 4984:78894): a day cell per day — hover for the
 * "+" create menu, click for the new-event popover — under a layer of event
 * cards placed by start day, span and track. The calendar's week view stacks
 * one per driver; the Live Board puts one in each row's week column.
 */
export function WeekDriverStrip({
  driverId,
  days,
  events,
  layout,
  overlapTopRule = false,
  leadingRule = true,
  dayMinWidth = WEEK_DAY_MIN,
  isSearchMode = false,
  onEventSelect,
  onEventCreate,
  onDraftCreate,
  onEventTypeCreate,
  onOpenLoad,
  className,
}: WeekDriverStripProps) {
  const { touchingEndIds, eventTrackIndex } = layout;

  const handleEventClick = (event: CalendarEvent, e: MouseEvent) => {
    e.stopPropagation();
    onEventSelect(event, { x: e.clientX, y: e.clientY });
  };

  const cards = events.map((event) => {
    const eventStart = new Date(event.start);
    const eventEnd = new Date(event.end);

    // Find the start day for this event in the current week
    let startDayIndex = days.findIndex((day) => isSameDay(day, eventStart));

    // If event doesn't start in this week, check if it overlaps
    if (startDayIndex === -1) {
      const weekStart = days[0];
      // An event that runs into this week starts on its first day; in search
      // mode a match from another week is pinned there too.
      if ((weekStart && eventEnd >= weekStart) || isSearchMode) {
        startDayIndex = 0;
      } else {
        return null;
      }
    }

    const startDay = days[startDayIndex];
    if (!startDay) return null;

    const { spanDays } = calculateEventSpan(event, startDay, days);
    const fullSpan = Math.max(1, Math.min(spanDays, days.length - startDayIndex));
    // Touching-end events render one day shorter; hover reveals the real width.
    const isTouchingEnd = touchingEndIds.has(event.id) && fullSpan > 1;
    const visualSpan = isTouchingEnd ? fullSpan - 1 : fullSpan;
    const pct = (columns: number) => `${(columns / days.length) * 100}%`;

    return (
      <div
        key={event.id}
        className={cn(
          "pointer-events-auto absolute z-10 w-(--card-w)",
          isTouchingEnd &&
            "transition-[width] duration-150 ease-out hover:z-50 hover:w-(--card-w-full)",
        )}
        style={
          {
            left: pct(startDayIndex),
            top: (eventTrackIndex[event.id] || 0) * WEEK_ROW_H,
            height: WEEK_ROW_H,
            "--card-w": pct(visualSpan),
            "--card-w-full": pct(fullSpan),
          } as CSSProperties
        }
      >
        <WeekEventCard
          event={event}
          onClick={(e) => handleEventClick(event, e)}
          onOpenLoad={onOpenLoad}
        />
      </div>
    );
  });

  return (
    // A floor, not a height: a host row taller than the cards (the Live Board's,
    // when another cell wraps) stretches the days — and their rules — with it.
    <div className={cn("relative flex", className)} style={{ minHeight: weekStripHeight(layout) }}>
      {days.map((day) => (
        <div
          key={day.toISOString()}
          className={cn(
            "relative flex-1 basis-0 border-l border-line",
            !leadingRule && "first:border-l-0",
          )}
          style={{ minWidth: dayMinWidth }}
        >
          <DayCreateCell
            variant="week"
            time={0}
            className="absolute inset-0 h-full w-full"
            onClick={(e) => onEventCreate(day, driverId, { x: e.clientX, y: e.clientY })}
            onCreateDraft={(rate, miles) => onDraftCreate?.(day, driverId, rate, miles)}
            onCreateEvent={(eventType) => onEventTypeCreate?.(day, driverId, eventType)}
          />
        </div>
      ))}

      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0",
          overlapTopRule ? "-top-px" : "top-0",
        )}
      >
        {cards}
      </div>
    </div>
  );
}
