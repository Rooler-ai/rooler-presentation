"use client";

import { format } from "date-fns";
import { useCallback, useMemo } from "react";

import { cn } from "@/shared/lib/cn";
import { EventCalendar, type CalendarEvent } from "@/shared/ui/event-calendar";

import { useMaintenanceCalendarQuery } from "../hooks/use-maintenance-calendar-query";
import { maintenanceToCalendarEvents } from "../lib/maintenance-to-calendar-events";
import { MaintenanceEventPreview } from "./maintenance-event-preview";
import { MaintenanceMileageList } from "./maintenance-mileage-list";

export interface MaintenanceCalendarViewProps {
  /** Open the detail page for the clicked maintenance item (event id = uuid). */
  onSelect: (id: string) => void;
  /** Start a new item due on the clicked day (`yyyy-MM-dd`); absent without `maintenance:create`. */
  onAddOnDay?: (dueDate: string) => void;
  /** The board's filter param — the calendar shows the same subset as the table. */
  filters?: string;
  /** Host layout hook — the board uses it to run the panels edge to edge. */
  className?: string;
}

/**
 * Maintenance Calendar view (Figma 4425:68554), shown instead of the table body
 * when the "Calendar" toggle in Table Settings is on: two `bg-surface` panels on
 * the secondary background. Date-tracked items sit on the shared
 * {@link EventCalendar}; meter-based items have no due date, so they live in the
 * companion {@link MaintenanceMileageList} rail. The board's filters (Truck /
 * Trailer quick filters, the filter panel) scope the request for BOTH panels.
 */
export function MaintenanceCalendarView({
  onSelect,
  onAddOnDay,
  filters,
  className,
}: MaintenanceCalendarViewProps) {
  const { items } = useMaintenanceCalendarQuery({ filters });
  const events = useMemo(() => maintenanceToCalendarEvents(items), [items]);
  const mileageItems = useMemo(
    () => items.filter((m) => m.track_by_miles && m.next_due_miles != null),
    [items],
  );

  // An event's id is its record's uuid — the hover card reads the rest of the
  // record from the list already on screen, no request of its own.
  const renderEventPreview = useCallback(
    (event: CalendarEvent) => {
      const maintenance = items.find((m) => m.uuid === event.id);
      return maintenance ? <MaintenanceEventPreview maintenance={maintenance} /> : null;
    },
    [items],
  );

  const handleEventSelect = useCallback((event: CalendarEvent) => onSelect(event.id), [onSelect]);
  const handleDayAdd = useMemo(
    () => (onAddOnDay ? (day: Date) => onAddOnDay(format(day, "yyyy-MM-dd")) : undefined),
    [onAddOnDay],
  );

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1 lg:flex-row",
        className,
      )}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface px-4 pt-3 pb-4">
        <EventCalendar
          events={events}
          readOnly
          onEventSelect={handleEventSelect}
          onDayAdd={handleDayAdd}
          renderEventPreview={renderEventPreview}
          agendaShowAllEvents
        />
      </div>
      <MaintenanceMileageList
        items={mileageItems}
        onSelect={onSelect}
        isFiltered={Boolean(filters)}
      />
    </div>
  );
}
