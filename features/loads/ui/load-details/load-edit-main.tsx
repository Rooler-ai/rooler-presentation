import type { UseFormReturn } from "react-hook-form";

import type { EditTripFormValues, EditWaypointsFormValues } from "@/shared/schemas";
import { Form } from "@/shared/ui/components/form";

import type { useEditWaypoints } from "../../hooks";
import type { LoadTrip, Waypoint } from "../../model/types";
import { SectionHeading } from "./section-heading";
import { StopsEditor } from "./stops-editor";
import { TripDetailsEditRow } from "./trip-details-edit-row";
import { TripTabs } from "./trip-tabs";

export interface LoadEditMainProps {
  /** All trips of the load — the tabs stay visible in edit mode. */
  trips: LoadTrip[];
  /** The SELECTED trip — the one the edit row and the stops below belong to. */
  trip: LoadTrip | null;
  onSelectTrip: (uuid: string) => void;
  tripForm: UseFormReturn<EditTripFormValues>;
  waypointsForm: UseFormReturn<EditWaypointsFormValues>;
  /** Stops of the SELECTED trip only, ordered. */
  waypoints: Waypoint[];
  waypointsEdit: ReturnType<typeof useEditWaypoints>;
  /** New stops append to the load's tail (the current trip) — false on historical tabs. */
  allowAddStops: boolean;
  isSaving: boolean;
  /**
   * The load is frozen. Stops are held by either lock, so the stops editor goes
   * read-only — but the trip row stays live: an invoice does not freeze crew or
   * miles, and under a settlement lock the save answers 409 and says so.
   */
  locked?: boolean;
  /** No `trip:update` — the trip row is shown but not editable. */
  tripReadOnly?: boolean;
}

/** Edit-mode main column: trip tabs, trip edit row, stops editor. */
export function LoadEditMain({
  trips,
  trip,
  onSelectTrip,
  tripForm,
  waypointsForm,
  waypoints,
  waypointsEdit,
  allowAddStops,
  isSaving,
  locked = false,
  tripReadOnly = false,
}: LoadEditMainProps) {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-1">
      {/* No status stepper in edit mode: status is not editable here, so the
          progress strip would only take space above the form. */}
      <div className="flex-1 bg-surface">
        <TripTabs trips={trips} selectedUuid={trip?.uuid ?? null} onSelect={onSelectTrip} />
        {trip ? (
          <section className="border-b border-line px-4 pt-4 pb-4">
            <SectionHeading>Trip Details</SectionHeading>
            <div className="mt-3">
              <Form {...tripForm}>
                <TripDetailsEditRow form={tripForm} disabled={isSaving || tripReadOnly} />
              </Form>
            </div>
          </section>
        ) : null}
        <section className="px-4 pt-4 pb-4">
          <SectionHeading>Stops</SectionHeading>
          <div className="mt-3">
            <Form {...waypointsForm}>
              <StopsEditor
                waypoints={waypoints}
                form={waypointsForm}
                onReorder={waypointsEdit.reorder}
                onAdd={waypointsEdit.addDraft}
                onRemove={waypointsEdit.removeWaypoint}
                drafts={waypointsEdit.drafts}
                onDraftType={waypointsEdit.setDraftType}
                onDraftPlace={waypointsEdit.createDraft}
                onDraftRemove={waypointsEdit.removeDraft}
                allowAdd={allowAddStops}
                disabled={waypointsEdit.isMutating || isSaving || locked}
              />
            </Form>
          </div>
        </section>
      </div>
    </main>
  );
}
