"use client";

import { addDays, addMonths, format, isSameMonth, subMonths } from "date-fns";
import { type ReactNode, useEffect, useMemo, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconChevronLeft, IconChevronRight } from "@/shared/ui/icons";

import { AgendaView } from "./agenda-view";
import { AgendaDaysToShow, EventGap, EventHeight } from "./constants";
import { EventPreviewContext, type EventPreviewRenderer } from "./event-item";
import { MonthView } from "./month-view";
import type { CalendarEvent, CalendarView } from "./types";

export interface EventCalendarProps {
  events?: CalendarEvent[];
  className?: string;
  initialView?: CalendarView;
  /**
   * Always on, whatever is passed: the calendar is view-only — it has no
   * "New event" action, no edit dialog and no dragging. The host owns creating
   * (`onDayAdd`) and opening (`onEventSelect`) an event. The prop is still
   * accepted so that the existing `<EventCalendar readOnly />` callers compile.
   */
  readOnly?: boolean;
  /**
   * Fired with the currently displayed date on mount and whenever the user
   * navigates (e.g. previous/next month). Lets a parent fetch events for the
   * visible range — used by the Compliance calendar to load each month.
   */
  onCurrentDateChange?: (date: Date) => void;
  /**
   * Handler for clicking an event — the host opens its own details (a dialog,
   * a page). Without it a click on an event does nothing.
   */
  onEventSelect?: (event: CalendarEvent) => void;
  /**
   * In Agenda view, render every event instead of only the fixed forward
   * window from the current date. Used when `events` are already scoped to a
   * range upstream (e.g. the Compliance month feed) so none are hidden.
   */
  agendaShowAllEvents?: boolean;
  /**
   * When provided, clicking a month-view day cell (anywhere but on an event) or
   * its corner "+" calls this with the cell's date — the "add on this day" entry
   * point (the parent owns the create flow).
   */
  onDayAdd?: (date: Date) => void;
  /**
   * Extra controls for the calendar's own bar, left of the view select — the
   * host's search box or a scoped filter (Figma 4425:70322).
   */
  toolbarSlot?: ReactNode;
  /**
   * Month-view days to wash like a hovered cell, as local `yyyy-MM-dd` keys — the
   * host marks where its search found something. Omit for no highlight.
   */
  highlightedDays?: ReadonlySet<string>;
  /**
   * Hover preview of a month-view event — the host returns the card's content
   * (or `null` for none). Shown to the right of the chip, in the grid and inside
   * the "+N more" list alike; clicking the chip is unchanged.
   */
  renderEventPreview?: EventPreviewRenderer;
}

const VIEW_OPTIONS: { value: CalendarView; label: string }[] = [
  { value: "month", label: "Month" },
  { value: "agenda", label: "Agenda" },
];

export function EventCalendar({
  events = [],
  className,
  initialView = "month",
  onCurrentDateChange,
  onEventSelect,
  agendaShowAllEvents = false,
  onDayAdd,
  toolbarSlot,
  highlightedDays,
  renderEventPreview,
}: EventCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>(initialView);

  // Notify the parent of the visible date on mount and on every navigation so
  // it can (re)fetch events for the displayed range.
  useEffect(() => {
    onCurrentDateChange?.(currentDate);
  }, [currentDate, onCurrentDateChange]);

  // Add keyboard shortcuts for view switching (Month / Agenda only)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Skip if user is typing in an input, textarea or contentEditable element
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case "m":
          setView("month");
          break;
        case "a":
          setView("agenda");
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handlePrevious = () => {
    if (view === "agenda") {
      // For agenda view, go back 30 days (a full month)
      setCurrentDate(addDays(currentDate, -AgendaDaysToShow));
    } else {
      setCurrentDate(subMonths(currentDate, 1));
    }
  };

  const handleNext = () => {
    if (view === "agenda") {
      // For agenda view, go forward 30 days (a full month)
      setCurrentDate(addDays(currentDate, AgendaDaysToShow));
    } else {
      setCurrentDate(addMonths(currentDate, 1));
    }
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // The host owns what a click on an event does; without a handler it does nothing.
  const handleEventSelect = (event: CalendarEvent) => {
    onEventSelect?.(event);
  };

  const viewTitle = useMemo(() => {
    if (view === "agenda") {
      // Show the month range for agenda view
      const start = currentDate;
      const end = addDays(currentDate, AgendaDaysToShow - 1);

      if (isSameMonth(start, end)) {
        return format(start, "yyyy MMMM");
      }
      return `${format(start, "MMM")} – ${format(end, "MMM yyyy")}`;
    }
    // Year first, as the design's period pill reads ("2026 May").
    return format(currentDate, "yyyy MMMM");
  }, [currentDate, view]);

  return (
    // No outer frame: the bar sits on the page and only the grid is a card
    // (Figma 4425:69284).
    <div
      className="flex min-h-0 flex-col gap-3 has-data-[slot=month-view]:flex-1"
      style={
        {
          "--event-gap": `${EventGap}px`,
          "--event-height": `${EventHeight}px`,
        } as React.CSSProperties
      }
    >
      <div className={cn("flex flex-wrap items-center justify-between gap-2", className)}>
        <div className="flex items-center gap-2">
          {/* Period pill: previous · "2026 May" · next, one 36px control. */}
          <div className="flex h-9 items-center gap-2 rounded-xl border border-line bg-surface-card px-3">
            <button
              type="button"
              aria-label="Previous"
              onClick={handlePrevious}
              className="flex size-5 cursor-pointer items-center justify-center rounded-sm text-label outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <IconChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <h2 className="min-w-[88px] text-center text-sm/[22px] font-medium whitespace-nowrap text-label">
              {viewTitle}
            </h2>
            <button
              type="button"
              aria-label="Next"
              onClick={handleNext}
              className="flex size-5 cursor-pointer items-center justify-center rounded-sm text-label outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <IconChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
          <Button
            variant="outline"
            className="h-9 cursor-pointer rounded-xl border-line bg-surface px-3 text-sm/[22px] font-medium text-label shadow-none"
            onClick={handleToday}
          >
            Today
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {toolbarSlot}
          <Select value={view} onValueChange={(next) => setView(next as CalendarView)}>
            <SelectTrigger
              aria-label="Calendar view"
              className="h-9 w-[110px] cursor-pointer rounded-[10px] border-line bg-surface px-3 text-sm/5 font-medium text-label shadow-none [&_svg]:size-5"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {VIEW_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* The grid card: 12px radius, hairline frame, clipped so the header's
          fill follows the corners. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border border-line bg-surface">
        {view === "month" && (
          <EventPreviewContext.Provider value={renderEventPreview ?? null}>
            <MonthView
              currentDate={currentDate}
              events={events}
              onEventSelect={handleEventSelect}
              onDayAdd={onDayAdd}
              highlightedDays={highlightedDays}
            />
          </EventPreviewContext.Provider>
        )}
        {view === "agenda" && (
          <AgendaView
            currentDate={currentDate}
            events={events}
            onEventSelect={handleEventSelect}
            showAllEvents={agendaShowAllEvents}
          />
        )}
      </div>
    </div>
  );
}
