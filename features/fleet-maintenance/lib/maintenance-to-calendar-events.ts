import type { CalendarEvent, EventColor } from "@/shared/ui/event-calendar";

import type { DisplayStatus, MaintenanceListRead } from "../model/types";

/** Colour each due event by its computed display status. */
const DISPLAY_STATUS_COLOR: Record<DisplayStatus, EventColor> = {
  upcoming: "sky",
  due_soon: "amber",
  expiry: "rose",
};

function getColor(status: DisplayStatus | null | undefined): EventColor {
  return (status && DISPLAY_STATUS_COLOR[status]) || "sky";
}

/** "Truck 102" / "Trailer 55" / "" for the unit a maintenance item targets. */
function unitLabel(m: MaintenanceListRead): string {
  if (m.truck) return `Truck ${m.truck.truck_number ?? ""}`.trim();
  if (m.trailer) return `Trailer ${m.trailer.trailer_number ?? ""}`.trim();
  return "";
}

function buildDescription(m: MaintenanceListRead): string {
  const procedure = m.procedure?.name ?? m.procedure_category?.name;
  const lines = [
    unitLabel(m) && `Unit: ${unitLabel(m)}`,
    procedure && `Procedure: ${procedure}`,
    m.assignee?.full_name && `Assignee: ${m.assignee.full_name}`,
  ].filter(Boolean) as string[];
  return lines.join("\n");
}

/** Map one maintenance item onto an all-day event on its next-due date. */
function toCalendarEvent(m: MaintenanceListRead): CalendarEvent | null {
  if (!m.next_due_date) return null;

  // `next_due_date` is yyyy-MM-dd; parse as local midnight so it lands on the
  // intended day regardless of timezone.
  const day = new Date(`${m.next_due_date}T00:00:00`);
  const number = m.maintenance_number != null ? `#${m.maintenance_number}` : "";

  return {
    id: m.uuid,
    title: m.title ?? number ?? "Maintenance",
    description: buildDescription(m),
    start: day,
    end: day,
    allDay: true,
    color: getColor(m.display_status),
    location: unitLabel(m) || undefined,
  };
}

/** Map the maintenance list onto read-only EventCalendar events (by due date). */
export function maintenanceToCalendarEvents(items: MaintenanceListRead[]): CalendarEvent[] {
  return items.map(toCalendarEvent).filter((e): e is CalendarEvent => e !== null);
}
