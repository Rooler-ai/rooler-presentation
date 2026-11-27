"use client";

import { format, getMinutes, isPast } from "date-fns";
import { createContext, type ReactNode, useContext } from "react";

import { cn } from "@/shared/lib/cn";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/shared/ui/components/hover-card";
import { IconChevronRight } from "@/shared/ui/icons";

import type { CalendarEvent } from "./types";
import { getBorderRadiusClasses, getEventColorClasses } from "./utils";

/**
 * Host-supplied hover preview of an event (see `EventCalendar.renderEventPreview`).
 * A context rather than a prop: month chips are rendered three levels down, both
 * in the grid and inside the "+N more" list, and all of them must get it.
 */
export type EventPreviewRenderer = (event: CalendarEvent) => ReactNode;
export const EventPreviewContext = createContext<EventPreviewRenderer | null>(null);

/**
 * Wraps a month chip in a hover card when the host previews events: opens to
 * the right after a short rest (a cursor crossing a busy cell must not flash
 * cards) and flips at the screen edge.
 */
function EventPreview({ event, children }: { event: CalendarEvent; children: ReactNode }) {
  const renderPreview = useContext(EventPreviewContext);
  const preview = renderPreview ? renderPreview(event) : null;
  if (!preview) return <>{children}</>;

  return (
    <HoverCard openDelay={300} closeDelay={80}>
      <HoverCardTrigger asChild>
        {/* Hover only. Radix also opens a hover card on focus, and the "+N more"
            popover hands focus to its first row on open — that row's card then
            stayed up until the pointer reached it, as if it were hovered.
            Radix composes our handler before its own and skips its own once the
            event is defaultPrevented, so the card stays mouse-driven; the chip
            itself stays keyboard-reachable. */}
        <div className="group/event-preview w-full" onFocus={(e) => e.preventDefault()}>
          {children}
        </div>
      </HoverCardTrigger>
      <HoverCardContent
        side="right"
        align="start"
        sideOffset={8}
        collisionPadding={12}
        className="w-72 rounded-xl border-line bg-surface p-3 shadow-lg"
        // The card is portaled, but React still bubbles its clicks to the day
        // cell — and a click there means "add on this day".
        onClick={(e) => e.stopPropagation()}
      >
        {preview}
      </HoverCardContent>
    </HoverCard>
  );
}

// Using date-fns format with custom formatting:
// 'h' - hours (1-12)
// 'a' - am/pm
// ':mm' - minutes with leading zero (only if the token 'mm' is present)
const formatTimeWithOptionalMinutes = (date: Date) => {
  return format(date, getMinutes(date) === 0 ? "ha" : "h:mma").toLowerCase();
};

interface EventWrapperProps {
  event: CalendarEvent;
  isFirstDay?: boolean;
  isLastDay?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
  children: React.ReactNode;
}

// Shared wrapper component for event styling
function EventWrapper({
  event,
  isFirstDay = true,
  isLastDay = true,
  onClick,
  className,
  children,
}: EventWrapperProps) {
  const isEventInPast = isPast(new Date(event.end));

  return (
    <button
      className={cn(
        // The 1px outline is the "this one" frame: transparent at rest, the chip's
        // own colour on hover and while its preview card is open (the trigger
        // wrapper carries `data-state`). An inset outline, not a border — it
        // takes no layout space, so nothing shifts when it appears.
        "group/chip flex size-full cursor-pointer select-none overflow-hidden px-1.5 text-left font-medium outline-1 -outline-offset-1 outline-transparent transition hover:outline-current focus-visible:ring-[3px] focus-visible:ring-ring/50 group-data-[state=open]/event-preview:outline-current",
        getEventColorClasses(event.color),
        getBorderRadiusClasses(isFirstDay, isLastDay),
        className,
      )}
      data-past-event={isEventInPast || undefined}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

interface EventItemProps {
  event: CalendarEvent;
  view: "month" | "agenda";
  onClick?: (e: React.MouseEvent) => void;
  isFirstDay?: boolean;
  isLastDay?: boolean;
  children?: React.ReactNode;
  className?: string;
}

export function EventItem({
  event,
  view,
  onClick,
  isFirstDay = true,
  isLastDay = true,
  children,
  className,
}: EventItemProps) {
  const eventColor = event.color;
  const displayStart = new Date(event.start);
  const displayEnd = new Date(event.end);

  if (view === "month") {
    return (
      <EventPreview event={event}>
        <EventWrapper
          className={cn(
            "mt-[var(--event-gap)] h-[var(--event-height)] items-center text-xs/[18px]",
            className,
          )}
          event={event}
          isFirstDay={isFirstDay}
          isLastDay={isLastDay}
          onClick={onClick}
        >
          {children || (
            <>
              <span className="min-w-0 flex-1 truncate">
                {!event.allDay && (
                  <span className="truncate font-normal opacity-70 sm:text-[11px]">
                    {formatTimeWithOptionalMinutes(displayStart)}{" "}
                  </span>
                )}
                {event.title}
              </span>
              {/* "Opens" cue in the chip's own colour: slides in from the left
                  on hover and stays while the chip's preview card is open. It
                  takes its width only then, so the title keeps the full chip at
                  rest; the title is `min-w-0 flex-1 truncate`, so a long name
                  gives way to it instead of pushing it out of the chip. */}
              <IconChevronRight
                aria-hidden="true"
                className="h-3.5 w-0 shrink-0 -translate-x-1 opacity-0 transition-all duration-200 ease-out group-hover/chip:ml-1 group-hover/chip:w-3.5 group-hover/chip:translate-x-0 group-hover/chip:opacity-100 group-data-[state=open]/event-preview:ml-1 group-data-[state=open]/event-preview:w-3.5 group-data-[state=open]/event-preview:translate-x-0 group-data-[state=open]/event-preview:opacity-100 motion-reduce:transition-none"
              />
            </>
          )}
        </EventWrapper>
      </EventPreview>
    );
  }

  // Agenda view - kept separate since it's significantly different
  return (
    <button
      className={cn(
        "flex w-full cursor-pointer flex-col gap-1 rounded-lg border-l-2 p-2 text-left outline-none transition focus-visible:ring-[3px] focus-visible:ring-ring/50",
        getEventColorClasses(eventColor),
        className,
      )}
      data-past-event={isPast(new Date(event.end)) || undefined}
      onClick={onClick}
      type="button"
    >
      <div className="break-words font-medium text-sm">{event.title}</div>
      <div className="break-words text-xs opacity-70">
        {event.allDay ? (
          <span>All day</span>
        ) : (
          <span className="uppercase">
            {formatTimeWithOptionalMinutes(displayStart)} -{" "}
            {formatTimeWithOptionalMinutes(displayEnd)}
          </span>
        )}
        {event.location && (
          <>
            <span className="px-1 opacity-35"> · </span>
            <span>{event.location}</span>
          </>
        )}
      </div>
      {event.description && (
        <div className="my-1 break-words text-xs opacity-90">{event.description}</div>
      )}
    </button>
  );
}
