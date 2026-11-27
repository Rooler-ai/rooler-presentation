"use client";

import type { ReactNode } from "react";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { EntityLink } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import type { LoadTrip } from "../../model/types";
import { dash, formatMoneyDecimal } from "./formatters";

interface StripCell {
  label: string;
  value: ReactNode;
  /** Mileage/money figures render one step larger (Figma 1023:55145). */
  large?: boolean;
}

export interface TripDetailsStripProps {
  trip: LoadTrip;
  /**
   * Miles the truck **actually** drove empty, from the trail's `deadhead`
   * summary (the backend's deadhead contract, `docs/guides/load-map-layers.md`). Null when the trip has no
   * fixes, or when the figure failed the legacy guard. The strip is a fixed
   * nine-cell row in Figma (986:53544), so this rides the Empty miles cell's
   * tooltip rather than becoming a tenth cell.
   */
  deadheadDrivenMiles?: number | null;
  /** `ended_at: null` — the truck has not reached its first stop yet. */
  deadheadOngoing?: boolean;
}

/**
 * Merged Trip Details strip (Figma 986:53544): the former tapcard + driver
 * grid collapsed into one row of nine read-only cells. Drivers, the truck and
 * the trailer cross-link to their detail pages (Figma 1948:151639) via the
 * shared `?from=` builders, so each target's back arrow returns here.
 */
const formatMiles = (miles: number | null) => (miles == null ? "—" : miles.toLocaleString("en-US"));

export function TripDetailsStrip({
  trip,
  deadheadDrivenMiles = null,
  deadheadOngoing = false,
}: TripDetailsStripProps) {
  const { truckPageHref, trailerPageHref, driverPageHref } = useEntityDetailUrlOpeners();
  const primaryDriver = trip.drivers.find((d) => d.is_primary) ?? trip.drivers[0];
  const secondaryDriver = trip.drivers.find((d) => d !== primaryDriver);

  const driverCell = (driver: typeof primaryDriver): ReactNode =>
    driver ? <EntityLink href={driverPageHref(driver.uuid)}>{driver.name}</EntityLink> : dash(null);

  const cells: StripCell[] = [
    // The backend issues a human-facing `internal_id` (e.g. `000042`); the uuid
    // prefix below is only a fallback for trips created before it existed.
    {
      label: "Trip ID",
      value: trip.internal_id?.trim() || trip.uuid.slice(0, 8).toUpperCase(),
    },
    { label: "Primary Driver", value: driverCell(primaryDriver) },
    { label: "Secondary Driver", value: driverCell(secondaryDriver) },
    {
      label: "Truck",
      value: trip.truck ? (
        // Via the shared builder, not a hand-built path: it appends `?from=`,
        // which is what sends the truck page's back arrow here rather than to
        // the trucks table.
        <EntityLink href={truckPageHref(trip.truck.uuid)}>{trip.truck.truck_number}</EntityLink>
      ) : (
        dash(null)
      ),
    },
    {
      label: "Trailer",
      value: trip.trailer ? (
        <EntityLink href={trailerPageHref(trip.trailer.uuid)}>
          {trip.trailer.trailer_number}
        </EntityLink>
      ) : (
        dash(null)
      ),
    },
    // Miles are null until the trip has been routed — a freshly split trip
    // arrives without deadhead, so every one of them needs the dash.
    { label: "Loaded mile", value: formatMiles(trip.loaded_miles), large: true },
    {
      label: "Empty miles",
      /* The cell keeps showing the PLANNED figure — it is what the trip was
         priced and paid on, and swapping it for the driven one would silently
         change what the number means. The driven miles sit behind the hover,
         where "planned 76, drove 82.4" is a comparison rather than a
         replacement. */
      value:
        deadheadDrivenMiles == null ? (
          formatMiles(trip.deadhead_miles)
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-default underline decoration-dotted underline-offset-4">
                {formatMiles(trip.deadhead_miles)}
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {deadheadDrivenMiles.toLocaleString("en-US", { maximumFractionDigits: 1 })} mi driven
              {deadheadOngoing ? " so far" : ""} / {formatMiles(trip.deadhead_miles)} planned
              {deadheadOngoing ? " — still running empty." : ""}
            </TooltipContent>
          </Tooltip>
        ),
      large: true,
    },
    { label: "Total miles", value: formatMiles(trip.total_miles), large: true },
    // The old server-computed "Driver gross" left with `load.financials`; the
    // stored per-trip gross (percentage-pay basis, edit-row "Trip gross") is
    // what remains to show here.
    {
      label: "Trip gross",
      value: trip.gross_amount != null ? formatMoneyDecimal(trip.gross_amount) : "—",
      large: true,
    },
  ];

  /* Figma 4498:60122: a card-tinted row of 62px cells, label over a semibold
     value, both 14px — the figures only get the taller 24px line. */
  return (
    <div className="grid grid-cols-3 overflow-hidden rounded-xl border border-line bg-surface-card lg:grid-cols-5 xl:flex xl:divide-x xl:divide-line">
      {cells.map((cell) => (
        <div
          key={cell.label}
          className="flex h-[62px] min-w-0 flex-1 flex-col justify-center gap-0.5 px-3 py-2 text-sm"
        >
          <div className="truncate font-medium text-label-tertiary">{cell.label}</div>
          <div
            className={
              cell.large
                ? "truncate leading-6 font-semibold text-label"
                : "flex min-w-0 items-center truncate font-semibold text-label"
            }
          >
            {cell.value}
          </div>
        </div>
      ))}
    </div>
  );
}
