import { BigCalendar } from "@/widgets/calendar";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";

export default function CalendarPage() {
  return (
    // Edge to edge (Trucks shell): a 55px page header over the calendar, the
    // tenant shell's padding cancelled here and reapplied around the content.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <EntityDetailPanels />
      <header className="flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <h1 className="text-xl leading-8 font-medium text-label">Calendar</h1>
      </header>
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <BigCalendar />
      </div>
    </div>
  );
}
