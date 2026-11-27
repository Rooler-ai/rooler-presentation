import { isSameDay } from "date-fns";

import type { CalendarEvent, EventColor } from "./types";

/**
 * Event chip colours of the design refresh (Figma 4425:70141): a 10% wash of the
 * accent, the accent as text, and — added by the chip itself on an event's first
 * day — a 2px accent bar on the left. Mapped onto the palette tokens, so dark
 * mode follows without per-colour overrides.
 */
const EVENT_COLOR_CLASSES: Record<EventColor, string> = {
  sky: "border-accent-blue bg-accent-blue/10 text-accent-blue hover:bg-accent-blue/15",
  amber: "border-accent-orange bg-accent-orange/10 text-accent-orange hover:bg-accent-orange/15",
  orange: "border-accent-orange bg-accent-orange/10 text-accent-orange hover:bg-accent-orange/15",
  violet: "border-accent-violet bg-accent-violet/10 text-accent-violet hover:bg-accent-violet/15",
  rose: "border-accent-red bg-accent-red/10 text-accent-red hover:bg-accent-red/15",
  emerald: "border-accent-green bg-accent-green/10 text-accent-green hover:bg-accent-green/15",
};

export function getEventColorClasses(color?: EventColor | string): string {
  return EVENT_COLOR_CLASSES[(color as EventColor) ?? "sky"] ?? EVENT_COLOR_CLASSES.sky;
}

/**
 * Corner radius and the left accent bar by the chip's position in a multi-day
 * event: the bar marks where an event STARTS, so continuation days go without it.
 */
export function getBorderRadiusClasses(isFirstDay: boolean, isLastDay: boolean): string {
  if (isFirstDay && isLastDay) return "rounded-lg border-l-2";
  if (isFirstDay) return "rounded-l-lg rounded-r-none border-l-2";
  if (isLastDay) return "rounded-r-lg rounded-l-none";
  return "rounded-none";
}

/**
 * Check if an event is a multi-day event
 */
export function isMultiDayEvent(event: CalendarEvent): boolean {
  const eventStart = new Date(event.start);
  const eventEnd = new Date(event.end);
  return event.allDay || eventStart.getDate() !== eventEnd.getDate();
}

/**
 * Filter events for a specific day
 */
export function getEventsForDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  return events
    .filter((event) => {
      const eventStart = new Date(event.start);
      return isSameDay(day, eventStart);
    })
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

/**
 * Sort events with multi-day events first, then by start time
 */
export function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort((a, b) => {
    const aIsMultiDay = isMultiDayEvent(a);
    const bIsMultiDay = isMultiDayEvent(b);

    if (aIsMultiDay && !bIsMultiDay) return -1;
    if (!aIsMultiDay && bIsMultiDay) return 1;

    return new Date(a.start).getTime() - new Date(b.start).getTime();
  });
}

/**
 * Get multi-day events that span across a specific day (but don't start on that day)
 */
export function getSpanningEventsForDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  return events.filter((event) => {
    if (!isMultiDayEvent(event)) return false;

    const eventStart = new Date(event.start);
    const eventEnd = new Date(event.end);

    // Only include if it's not the start day but is either the end day or a middle day
    return (
      !isSameDay(day, eventStart) &&
      (isSameDay(day, eventEnd) || (day > eventStart && day < eventEnd))
    );
  });
}

/**
 * Get all events visible on a specific day (starting, ending, or spanning)
 */
export function getAllEventsForDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  return events.filter((event) => {
    const eventStart = new Date(event.start);
    const eventEnd = new Date(event.end);
    return (
      isSameDay(day, eventStart) || isSameDay(day, eventEnd) || (day > eventStart && day < eventEnd)
    );
  });
}

/**
 * Get all events for a day (for agenda view)
 */
export function getAgendaEventsForDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  return events
    .filter((event) => {
      const eventStart = new Date(event.start);
      const eventEnd = new Date(event.end);
      return (
        isSameDay(day, eventStart) ||
        isSameDay(day, eventEnd) ||
        (day > eventStart && day < eventEnd)
      );
    })
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}
