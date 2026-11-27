"use client";

import { useState, type ReactNode } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { IconCheckCircle, IconSend01 } from "@/shared/ui/icons";

import type { Load, LoadTrip } from "../../model/types";
import { ApSummaryCard } from "./ap-summary-card";
import { DispatchTripDialog } from "./dispatch-trip-dialog";
import { DriverEarningsPanel } from "./driver-earnings-panel";
import { PendingStatusChangeControl } from "./pending-status-change-control";
import { SectionHeading } from "./section-heading";
import { TripDetailsStrip } from "./trip-details-strip";
import { TripRoutedAs } from "./trip-routed-as";

export interface TripSectionProps {
  load: Load;
  trip: LoadTrip;
  /** Actual empty miles + whether that leg is still running — see the strip. */
  deadheadDrivenMiles?: number | null;
  deadheadOngoing?: boolean;
  /**
   * The trip / invoice tabs row — rendered inside the first island so it sits
   * on the same white as the Trip Details strip (the page owns the tabs, the
   * section owns the islands).
   */
  tabs: ReactNode;
  /** Map + waypoint cards block — owned by the page (shared with the no-trip layout). */
  mapAndWaypoints: ReactNode;
  /**
   * Row-end actions for the Driver earnings panel's linehaul rows, passed
   * straight through — composed at the app layer because correcting a driver's
   * share is an accounting act (see `DriverEarningsPanelProps`).
   */
  linehaulActionsSlot?: (ctx: {
    tripUuid: string;
    driverUuid: string;
    isIncluded: boolean;
  }) => ReactNode;
}

/** View-mode body for the selected trip: details strip, map/waypoints, earnings/AP aside. */
export function TripSection({
  load,
  trip,
  deadheadDrivenMiles,
  deadheadOngoing,
  tabs,
  mapAndWaypoints,
  linehaulActionsSlot,
}: TripSectionProps) {
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const canDispatch = useCan(PERMISSIONS.TRIP_DISPATCH);

  return (
    <div className="flex flex-1 flex-col gap-1">
      {/* White islands on the page's grey, the same way the right rail is its
          own island: the tabs row, Trip Details, the map with its stops, the
          earnings table, the payroll card. Every island keeps the rail's inner
          rhythm — 12px above and below its content. */}
      <div className="bg-surface">{tabs}</div>
      {/* Merged Trip Details strip (Figma 986:53544) — the old
          tapcard + Driver info grid collapsed into one row. */}
      <section className="bg-surface px-4 py-3">
        <div className="flex items-end justify-between gap-3">
          <SectionHeading>Trip Details</SectionHeading>
          <div className="flex items-center gap-2">
            {/* One pending request per load (not per trip) — the driver asks,
                the dispatcher resolves right here (Figma 1023:55126). */}
            {load.pending_status_change ? (
              <PendingStatusChangeControl pending={load.pending_status_change} />
            ) : null}
            {/* Once it is out, this is a plain state marker — the button has
                nothing left to do here. Sending it a second time is a
                deliberate act rather than a stray click on a status, so it
                lives in the header's ⋮ ("Send to driver again"). */}
            {trip.dispatched ? (
              <span className="flex h-9 items-center gap-1.5 text-sm font-medium text-label-secondary">
                <IconCheckCircle className="size-4 text-accent-green" />
                Dispatched
              </span>
            ) : canDispatch ? (
              <button
                type="button"
                onClick={() => setDispatchOpen(true)}
                className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-50"
              >
                <IconSend01 className="size-4" />
                Send to driver
              </button>
            ) : null}
          </div>
        </div>
        <div className="mt-3">
          <TripDetailsStrip
            trip={trip}
            deadheadDrivenMiles={deadheadDrivenMiles}
            deadheadOngoing={deadheadOngoing}
          />
          <TripRoutedAs profile={trip.vehicle_profile} />
        </div>
      </section>
      {/* Full width, top to bottom (Figma 4587:63828): the map with the stops
          under it, then the earnings table, then the payroll card — no side
          column, so the stop rows and the table get the whole page. */}
      <section className="bg-surface px-4 py-3">{mapAndWaypoints}</section>
      <section className="bg-surface px-4 py-3">
        {/* A trip closed by a split stays payable until its settlement is
            finalized — the panel locks itself off `/trips/{uuid}/settlement`. */}
        <DriverEarningsPanel load={load} trip={trip} linehaulActionsSlot={linehaulActionsSlot} />
      </section>
      <section className="flex-1 bg-surface px-4 py-3">
        <ApSummaryCard load={load} trip={trip} />
      </section>

      <DispatchTripDialog
        load={load}
        trip={trip}
        open={dispatchOpen}
        onOpenChange={setDispatchOpen}
      />
    </div>
  );
}
