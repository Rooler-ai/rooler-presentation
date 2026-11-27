"use client";

import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type React from "react";
import { useEffect, useMemo, useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { IconChevronDown, IconPlus } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { EventGap, EventHeight } from "./constants";
import { EventItem } from "./event-item";
import type { CalendarEvent } from "./types";
import { useEventVisibility } from "./use-event-visibility";
import {
  getAllEventsForDay,
  getEventColorClasses,
  getEventsForDay,
  getSpanningEventsForDay,
  sortEvents,
} from "./utils";

interface MonthViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  onEventSelect: (event: CalendarEvent) => void;
  /**
   * Optional per-day "add": a click anywhere in the cell except on an event, with
   * the 16px corner plus as its visible (and keyboard-reachable) handle.
   */
  onDayAdd?: (date: Date) => void;
  /** Days to wash like a hovered cell — local `yyyy-MM-dd` keys. */
  highlightedDays?: ReadonlySet<string>;
}

export function MonthView({
  currentDate,
  events,
  onEventSelect,
  onDayAdd,
  highlightedDays,
}: MonthViewProps) {
  const days = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

    return eachDayOfInterval({ end: calendarEnd, start: calendarStart });
  }, [currentDate]);

  const weekdays = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const date = addDays(startOfWeek(new Date()), i);
      return format(date, "EEE");
    });
  }, []);

  const weeks = useMemo(() => {
    const result = [];
    let week = [];

    for (let i = 0; i < days.length; i++) {
      week.push(days[i]);
      if (week.length === 7 || i === days.length - 1) {
        result.push(week);
        week = [];
      }
    }

    return result;
  }, [days]);

  const handleEventClick = (event: CalendarEvent, e: React.MouseEvent) => {
    e.stopPropagation();
    onEventSelect(event);
  };

  const [isMounted, setIsMounted] = useState(false);
  const { contentRef, getVisibleEventCount } = useEventVisibility({
    eventGap: EventGap,
    eventHeight: EventHeight,
  });

  useEffect(() => {
    setIsMounted(true);
  }, []);

  return (
    <div className="contents" data-slot="month-view">
      {/* 47px weekday row on the card background, names left-aligned over their
          column (Figma 4425:69913). */}
      <div className="grid h-[47px] shrink-0 grid-cols-7 border-line border-b bg-surface-card">
        {weekdays.map((day) => (
          <div
            className="flex items-center border-line border-r px-3 text-sm/[22px] font-medium text-label-secondary last:border-r-0"
            key={day}
          >
            {day}
          </div>
        ))}
      </div>
      <div className="grid flex-1 auto-rows-fr">
        {weeks.map((week, weekIndex) => (
          <div className="grid grid-cols-7 [&:last-child>*]:border-b-0" key={`week-${weekIndex}`}>
            {week.map((day, dayIndex) => {
              if (!day) return null; // Skip if day is undefined

              const dayEvents = getEventsForDay(events, day);
              const spanningEvents = getSpanningEventsForDay(events, day);
              const isCurrentMonth = isSameMonth(day, currentDate);
              const allDayEvents = [...spanningEvents, ...dayEvents];
              const allEvents = getAllEventsForDay(events, day);

              const isReferenceCell = weekIndex === 0 && dayIndex === 0;
              const visibleCount = isMounted
                ? getVisibleEventCount(allDayEvents.length)
                : undefined;
              const hasMore = visibleCount !== undefined && allDayEvents.length > visibleCount;
              const remainingCount = hasMore ? allDayEvents.length - visibleCount : 0;
              // "+N more" wears the colour of the first event it hides, so it
              // reads as part of the day's stack (a day can mix colours).
              const moreColor = hasMore ? sortEvents(allDayEvents)[visibleCount]?.color : undefined;

              return (
                <div
                  className="group relative border-line border-r border-b bg-surface last:border-r-0 data-outside-cell:text-label-tertiary"
                  data-outside-cell={!isCurrentMonth || undefined}
                  data-today={isToday(day) || undefined}
                  key={day.toString()}
                >
                  {onDayAdd && (
                    <button
                      type="button"
                      aria-label={`Add on ${format(day, "MMM d")}`}
                      className="absolute right-[10px] bottom-[10px] z-10 flex size-4 cursor-pointer items-center justify-center rounded-sm text-label-tertiary outline-none transition hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDayAdd(day);
                      }}
                    >
                      <IconPlus className="size-4" aria-hidden="true" />
                    </button>
                  )}
                  <div
                    // The bottom inset keeps chips clear of the corner plus.
                    className={cn(
                      "flex h-full flex-col overflow-hidden px-0.5 py-1 sm:px-1",
                      "gap-1.5 p-[10px] sm:px-[10px]",
                      onDayAdd && "cursor-pointer pb-[30px] hover:bg-surface-secondary",
                      highlightedDays?.has(format(day, "yyyy-MM-dd")) && "bg-surface-secondary",
                    )}
                    // The whole cell is the "add on this day" target when the
                    // host owns creation; chips and "+N more" stop the click
                    // themselves, so it never fires from an event.
                    onClick={onDayAdd ? () => onDayAdd(day) : undefined}
                  >
                    {/* 16/20 day number; today wears the 28px primary disc. */}
                    <div className="inline-flex h-7 min-w-7 shrink-0 items-center self-start rounded-full text-base/5 font-medium group-data-today:justify-center group-data-today:bg-primary group-data-today:px-1 group-data-today:text-primary-foreground">
                      {format(day, "d")}
                    </div>
                    <div
                      // Four chip slots on a desktop: three events and the "+N more" row
                      // (the counter takes a slot of its own — see `useEventVisibility`).
                      className="min-h-[calc((var(--event-height)+var(--event-gap))*2)] flex-1 sm:min-h-[calc((var(--event-height)+var(--event-gap))*3)] lg:min-h-[calc((var(--event-height)+var(--event-gap))*4)]"
                      ref={isReferenceCell ? contentRef : null}
                    >
                      {sortEvents(allDayEvents).map((event, index) => {
                        const eventStart = new Date(event.start);
                        const eventEnd = new Date(event.end);
                        const isFirstDay = isSameDay(day, eventStart);
                        const isLastDay = isSameDay(day, eventEnd);

                        const isHidden = isMounted && visibleCount && index >= visibleCount;

                        if (!visibleCount) return null;

                        if (!isFirstDay) {
                          return (
                            <div
                              aria-hidden={isHidden ? "true" : undefined}
                              className="aria-hidden:hidden"
                              key={`spanning-${event.id}-${day.toISOString().slice(0, 10)}`}
                            >
                              <EventItem
                                event={event}
                                isFirstDay={isFirstDay}
                                isLastDay={isLastDay}
                                onClick={(e) => handleEventClick(event, e)}
                                view="month"
                              >
                                <div aria-hidden={true} className="invisible">
                                  {!event.allDay && (
                                    <span>{format(new Date(event.start), "h:mm")} </span>
                                  )}
                                  {event.title}
                                </div>
                              </EventItem>
                            </div>
                          );
                        }

                        return (
                          <div
                            aria-hidden={isHidden ? "true" : undefined}
                            className="aria-hidden:hidden"
                            key={event.id}
                          >
                            {/* `touch-none` and the auto height are what the chip's
                                former drag wrapper rendered — kept so the grid's
                                markup and touch behaviour stay as they were. */}
                            <div className="touch-none" style={{ height: "auto" }}>
                              <EventItem
                                event={event}
                                isFirstDay={isFirstDay}
                                isLastDay={isLastDay}
                                onClick={(e) => handleEventClick(event, e)}
                                view="month"
                              />
                            </div>
                          </div>
                        );
                      })}

                      {hasMore && (
                        <Popover modal>
                          <PopoverTrigger asChild>
                            {/* Reads as a control, not as a caption: the chip
                                wash of the day's next hidden event — without the
                                chips' left bar — and a disclosure chevron. */}
                            <button
                              aria-label={`Show all ${allDayEvents.length} events on ${format(day, "MMM d")}`}
                              className={cn(
                                "group/more mt-(--event-gap) flex h-(--event-height) w-full cursor-pointer select-none items-center justify-between gap-1 overflow-hidden rounded-lg px-1.5 text-left text-xs/[18px] font-medium outline-none transition focus-visible:ring-[3px] focus-visible:ring-ring/50",
                                getEventColorClasses(moreColor),
                              )}
                              onClick={(e) => e.stopPropagation()}
                              type="button"
                            >
                              <span className="truncate">
                                +{remainingCount} <span className="max-sm:sr-only">more</span>
                              </span>
                              <IconChevronDown
                                className="size-3.5 shrink-0 transition-transform group-data-[state=open]/more:rotate-180"
                                aria-hidden="true"
                              />
                            </button>
                          </PopoverTrigger>
                          <PopoverContent
                            // Keep focus on the "+N more" button: moving it into
                            // the list would land on the first chip and read as
                            // a hover there.
                            onOpenAutoFocus={(e) => e.preventDefault()}
                            align="center"
                            // A fixed, compact width: the list never grows with its longest
                            // title — chips truncate inside it, as they do in a cell.
                            className="max-h-80 w-56 overflow-y-auto p-3"
                            // A portal still bubbles React events to the cell:
                            // a click on the list's padding must not start "add".
                            onClick={(e) => e.stopPropagation()}
                            style={
                              {
                                "--event-height": `${EventHeight}px`,
                              } as Record<string, string>
                            }
                          >
                            <div className="min-w-0 space-y-2">
                              <div className="text-sm/5 font-medium text-label">
                                {format(day, "EEE d")}
                              </div>
                              <div className="min-w-0 space-y-1">
                                {sortEvents(allEvents).map((event) => {
                                  const eventStart = new Date(event.start);
                                  const eventEnd = new Date(event.end);
                                  const isFirstDay = isSameDay(day, eventStart);
                                  const isLastDay = isSameDay(day, eventEnd);

                                  return (
                                    <EventItem
                                      event={event}
                                      isFirstDay={isFirstDay}
                                      isLastDay={isLastDay}
                                      key={event.id}
                                      onClick={(e) => handleEventClick(event, e)}
                                      view="month"
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
