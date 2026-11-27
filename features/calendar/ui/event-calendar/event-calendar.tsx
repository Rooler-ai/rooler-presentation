"use client";

import { EventGap, EventHeight, DriverRowHeight } from "../../lib/constants";
import { useCalendarEventInteractions } from "../../hooks/use-calendar-event-interactions";
import { EventPopover } from "./event-popover";
import { useCalendarContext } from "./calendar-context";
import type { CalendarEvent, Driver } from "../../model/types";
import { WeekView } from "./week-view";
import { SpreadsheetWeekView } from "./spreadsheet-week-view";
import { cn } from "@/shared/lib/cn";

export interface EventCalendarProps {
  events?: CalendarEvent[];
  drivers: Driver[];
  isLoading?: boolean;
  onEventAdd?: (event: CalendarEvent) => void;
  onEventUpdate?: (event: CalendarEvent) => void;
  onEventDelete?: (eventId: string) => void;
  className?: string;
  showNavigation?: boolean;
  driverDispatcherMap?: Record<string, string>; // Map of driver.id to dispatcher.uuid
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  onOpenLoad?: (loadId: string) => void;
  onOpenDriver?: (driverId: string) => void;
  onOpenTruck?: (truckId: string) => void;
  onOpenTrailer?: (trailerId: string) => void;
  isSearchMode?: boolean;
  /** "default" = current calendar grid, "spreadsheet" = reference-style board. */
  variant?: "default" | "spreadsheet";
}

export function EventCalendar({
  events = [],
  drivers,
  isLoading,
  onEventAdd,
  onEventUpdate,
  onEventDelete,
  className,
  driverDispatcherMap = {},
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  onOpenLoad,
  onOpenDriver,
  onOpenTruck,
  onOpenTrailer,
  isSearchMode = false,
  variant = "default",
}: EventCalendarProps) {
  // Use the shared calendar context instead of local state
  const { currentDate } = useCalendarContext();
  const { onEventSelect, onEventCreate, onDraftCreate, onEventTypeCreate, popover } =
    useCalendarEventInteractions({
      events,
      driverDispatcherMap,
      onEventAdd,
      onEventUpdate,
      onEventDelete,
    });

  return (
    <div
      className={cn("flex h-full flex-col rounded-lg has-data-[slot=month-view]:flex-1", className)}
      style={
        {
          "--event-height": `${EventHeight}px`,
          "--event-gap": `${EventGap}px`,
          "--driver-row-height": `${DriverRowHeight}px`,
        } as React.CSSProperties
      }
    >
      <div className="flex flex-1 flex-col h-full min-h-0">
        {variant === "spreadsheet" ? (
          <SpreadsheetWeekView
            currentDate={currentDate}
            events={events}
            hasMore={hasMore}
            isLoadingMore={isLoadingMore}
            onLoadMore={onLoadMore}
            drivers={drivers}
            isLoading={isLoading}
            onEventSelect={onEventSelect}
            onEventCreate={onEventCreate}
            onDraftCreate={onDraftCreate}
            onEventTypeCreate={onEventTypeCreate}
            driverDispatcherMap={driverDispatcherMap}
            onOpenLoad={onOpenLoad}
            onOpenDriver={onOpenDriver}
            onOpenTruck={onOpenTruck}
            onOpenTrailer={onOpenTrailer}
            isSearchMode={isSearchMode}
          />
        ) : (
          <WeekView
            currentDate={currentDate}
            events={events}
            hasMore={hasMore}
            isLoadingMore={isLoadingMore}
            onLoadMore={onLoadMore}
            drivers={drivers}
            isLoading={isLoading}
            onEventSelect={onEventSelect}
            onEventCreate={onEventCreate}
            onDraftCreate={onDraftCreate}
            onEventTypeCreate={onEventTypeCreate}
            driverDispatcherMap={driverDispatcherMap}
            onOpenLoad={onOpenLoad}
            onOpenDriver={onOpenDriver}
            onOpenTruck={onOpenTruck}
            onOpenTrailer={onOpenTrailer}
            isSearchMode={isSearchMode}
          />
        )}
      </div>

      <EventPopover {...popover} />
    </div>
  );
}
