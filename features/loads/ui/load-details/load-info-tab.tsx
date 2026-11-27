"use client";

import { useMemo, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import type { LoadTripType } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import {
  CopyValue,
  DispatcherPageLink,
  EntityLink,
  GridTable,
  GridTableColGroup,
  GridTableResizeHandle,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  InfoGridPanel,
  useGridTableColumnWidths,
  type GridTableColumnWidth,
  type InfoGridItem,
} from "@/shared/ui";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconContainer, IconCopy06, IconRoute } from "@/shared/ui/icons";
import { copyToClipboardWithToast } from "@/shared/ui/copy-to-clipboard";

import { waypointsForTrip } from "../../lib/trip-waypoints";
import { getEffectiveLoadStatus } from "../../model/status-config";
import type { Load, LoadTrip, Waypoint } from "../../model/types";
import { dash, formatMoneyExact, formatScheduled } from "./formatters";
import { StatusBadge } from "./load-information-panel";
import { routeProviderLabel } from "./route-provider";
import { SectionHeading } from "./section-heading";
import { TypeLabel } from "./waypoint-cards";

export interface LoadInfoTabProps {
  load: Load;
  /** All trips of the load, oldest first — the page sorts them once. */
  trips: LoadTrip[];
  /**
   * Which routing engine computed the miles shown ("here" | "google"): the
   * saved route's provider of the trip the page is on (`RouteSavedRead`).
   * Nullish = never routed, the cell shows the dash.
   */
  routeProvider?: string | null;
  /**
   * The Invoice card, composed at the app layer (`ArLoadInvoiceCard`) —
   * `features/loads` may not import `features/accounting/ar`. Omitted → the
   * row is the two load cards.
   */
  invoiceCardSlot?: ReactNode;
}

const formatMiles = (miles: number | null | undefined) =>
  miles == null ? "—" : `${miles.toLocaleString("en-US", { maximumFractionDigits: 1 })} mi`;

/** "City ST 89437" — the address's second line, as the stop rows print it. */
const placeCityState = (place: Waypoint["place"]) =>
  dash([place?.city, place?.state, place?.postal_code].filter(Boolean).join(" ") || null);

/** "Cudahy, Wisconsin"-style stop label for the Trips table. */
const placeCity = (waypoint: Waypoint | undefined) => {
  const place = waypoint?.place;
  return dash([place?.city, place?.state].filter(Boolean).join(", ") || null);
};

/** A truncated address cell with the copy glyph at its right edge and the full text on hover. */
function AddressCell({ value, copyTitle }: { value: string; copyTitle: string }) {
  if (value === "—") return <>—</>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="min-w-0 flex-1 truncate">{value}</span>
        </TooltipTrigger>
        <TooltipContent>{value}</TooltipContent>
      </Tooltip>
      <button
        type="button"
        aria-label={`Copy ${copyTitle}`}
        onClick={() => void copyToClipboardWithToast(value, copyTitle)}
        className="shrink-0 text-label-tertiary hover:text-label-secondary"
      >
        <IconCopy06 className="size-4" />
      </button>
    </span>
  );
}

/** Title + grid band, the way Figma stacks Waypoints / Trips / Special Instructions. */
function Band({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 bg-surface px-4 py-3">
      <SectionHeading>{title}</SectionHeading>
      {children}
    </section>
  );
}

const headCell = cn(gridTableHeadCellClass, "relative whitespace-nowrap");

/** `LoadRead.trip_type` → the Mileage Calculation cell's words. */
const TRIP_TYPE_LABEL: Record<LoadTripType, string> = {
  one_way: "One way",
  round_trip: "Round trip",
};
const bodyCell = cn(gridTableBodyCellClass, "h-11 px-3");

/* Starting widths (Figma 2920:74189, scaled to the page); the last column of
   each table takes the rest. Drags are remembered per table in this browser. */
const WAYPOINT_COLUMNS: GridTableColumnWidth[] = [
  { id: "type", width: 140, minWidth: 110 },
  { id: "place", width: 200 },
  { id: "street", width: 200 },
  { id: "cityState", width: 180 },
  { id: "start", width: 160, minWidth: 120 },
  { id: "end", width: null },
];
const TRIP_COLUMNS: GridTableColumnWidth[] = [
  { id: "no", width: 48, minWidth: 40 },
  { id: "tripId", width: 140, minWidth: 90 },
  { id: "status", width: 120, minWidth: 100 },
  { id: "pickup", width: 140 },
  { id: "deliver", width: 140 },
  { id: "driver", width: 150 },
  { id: "truck", width: 110, minWidth: 80 },
  { id: "trailer", width: 110, minWidth: 80 },
  { id: "gross", width: null },
];

/** A header cell of a resizable table: label + the drag handle on its right edge. */
function ResizableHead({
  children,
  onResize,
}: {
  children: ReactNode;
  onResize?: (event: ReactPointerEvent<HTMLElement>) => void;
}) {
  return (
    <TableHead className={headCell}>
      {children}
      {onResize ? <GridTableResizeHandle onPointerDown={onResize} /> : null}
    </TableHead>
  );
}

/**
 * The load page's Load info tab (Figma 2920:74189): the load's own facts in
 * three cards (Load info, Mileage Calculation, Invoice), then every stop, every
 * trip and the rate confirmation's special instructions as full-width bands.
 * Read-only — the fields are edited through the page's Edit load mode.
 *
 * Figma also shows an "Equipment" cell; the load has no such field and the
 * user chose to leave it out for now (BAC-432).
 */
export function LoadInfoTab({ load, trips, routeProvider, invoiceCardSlot }: LoadInfoTabProps) {
  const { truckPageHref, trailerPageHref, driverPageHref } = useEntityDetailUrlOpeners();
  const waypointCols = useGridTableColumnWidths(
    WAYPOINT_COLUMNS,
    "grid-table:load-info-waypoints:widths",
  );
  const tripCols = useGridTableColumnWidths(TRIP_COLUMNS, "grid-table:load-info-trips:widths");

  const waypoints = useMemo(
    () => [...load.waypoints].sort((a, b) => a.order - b.order),
    [load.waypoints],
  );

  const loadItems = useMemo((): InfoGridItem[] => {
    return [
      /* The company the load belongs to — under several selected companies
         this is what tells the loads apart (the broker's MC number used to sit
         here; it is the broker's fact, on the broker page). */
      { label: "Company", value: load.company?.name?.trim() || null },
      {
        label: "Load ID",
        value: load.load_number ? (
          <CopyValue value={load.load_number} copyTitle="Load number" />
        ) : null,
      },
      {
        label: "Internal ID",
        value: load.internal_id ? (
          <CopyValue value={load.internal_id} copyTitle="Internal ID" />
        ) : null,
      },
      {
        /* The load's own figure, not a trip's gross: a load with no trip yet
           (no driver) has no Trip tab, so this is the one place its rate shows. */
        label: "Rate",
        value:
          load.rate != null ? (
            <CopyValue value={formatMoneyExact(load.rate)} copyTitle="Rate" />
          ) : null,
      },
      { label: "Commodity", value: load.commodity?.trim() || null },
      {
        label: "Weight",
        value: load.weight != null ? `${load.weight.toLocaleString("en-US")} LBS` : null,
      },
      /* The same chip the Trip tab's Load Information panel leads with — the
         effective status (the trip's while one is running), so a load without a
         trip yet still says where it stands. */
      {
        label: "Status",
        /* The chip is a flex box; on its own in the cell it would fill the width. */
        value: (
          <div className="flex">
            <StatusBadge
              status={
                load.effective_status || getEffectiveLoadStatus(load.status, load.trip?.trip_status)
              }
            />
          </div>
        ),
      },
      {
        label: "Dispatcher",
        value: load.dispatcher ? (
          <DispatcherPageLink
            dispatcherUuid={load.dispatcher.uuid}
            name={load.dispatcher.user.full_name}
          />
        ) : (
          (load.assigned_team?.name ?? null)
        ),
      },
    ];
  }, [load]);

  const mileageItems = useMemo((): InfoGridItem[] => {
    /* Per-trip figures summed across the load: after a relay split the load's
       miles are the trips' miles together. A trip that was never routed has
       nulls, which simply do not count. */
    const sum = (pick: (trip: LoadTrip) => number | null) => {
      const values = trips.map(pick).filter((v): v is number => v != null);
      return values.length ? values.reduce((a, b) => a + b, 0) : null;
    };
    const loaded = sum((t) => t.loaded_miles);
    const empty = sum((t) => t.deadhead_miles);
    const total = load.total_miles ?? sum((t) => t.total_miles);
    return [
      { label: "Loaded", value: loaded == null ? null : formatMiles(loaded) },
      { label: "Empty", value: empty == null ? null : formatMiles(empty) },
      { label: "Total", value: total == null ? null : formatMiles(total) },
      {
        label: "Rate / mile",
        value: load.calculated_rpm != null ? formatMoneyExact(load.calculated_rpm) : null,
      },
      /* The load's own routing fact (`LoadRead.trip_type`): a round trip is
         why Total carries the way back. */
      { label: "Trip type", value: load.trip_type ? TRIP_TYPE_LABEL[load.trip_type] : null },
      { label: "Stops", value: String(waypoints.length) },
      /* Who computed the figures above — a dispatcher reading HERE and Google
         miles side by side needs to know which one this is. Last, on a row of
         its own: it is about the whole grid, not one figure. */
      { label: "Mileage provider", value: routeProviderLabel(routeProvider), span: "full" },
    ];
  }, [
    load.total_miles,
    load.calculated_rpm,
    load.trip_type,
    routeProvider,
    trips,
    waypoints.length,
  ]);

  /* One string from the rate confirmation; Figma numbers each line. */
  const instructions = useMemo(
    () =>
      (load.special_instructions ?? "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    [load.special_instructions],
  );

  return (
    <div className="flex flex-1 flex-col gap-1">
      <div className="flex flex-col items-stretch gap-1 xl:flex-row">
        {/* Each card is its own white island with the framed grey-strip
            panel inside (Figma 2920:74792). */}
        <section className="flex min-w-0 flex-1 flex-col bg-surface px-4 py-3">
          <InfoGridPanel
            icon={IconContainer}
            title="Load info"
            items={loadItems}
            className="flex-1"
          />
        </section>
        <section className="flex min-w-0 flex-1 flex-col bg-surface px-4 py-3">
          <InfoGridPanel
            icon={IconRoute}
            title="Mileage Calculation"
            items={mileageItems}
            className="flex-1"
          />
        </section>
        {invoiceCardSlot ? (
          <section className="flex min-w-0 flex-1 flex-col bg-surface px-4 py-3">
            {invoiceCardSlot}
          </section>
        ) : null}
      </div>

      <Band title="Waypoints">
        <GridTable minWidth="min-w-[960px]">
          <GridTableColGroup widths={waypointCols.widths} />
          <TableHeader className="bg-surface-secondary">
            <TableRow className="border-line hover:bg-transparent">
              <ResizableHead onResize={waypointCols.startResize("type")}>Stop type</ResizableHead>
              <ResizableHead onResize={waypointCols.startResize("place")}>Place</ResizableHead>
              <ResizableHead onResize={waypointCols.startResize("street")}>Street</ResizableHead>
              <ResizableHead onResize={waypointCols.startResize("cityState")}>
                City State
              </ResizableHead>
              <ResizableHead onResize={waypointCols.startResize("start")}>
                Appointment start
              </ResizableHead>
              <ResizableHead>Appointment end</ResizableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {waypoints.length ? (
              waypoints.map((waypoint) => (
                <TableRow key={waypoint.uuid} className="border-line hover:bg-transparent">
                  <TableCell className={bodyCell}>
                    <TypeLabel type={waypoint.type} />
                  </TableCell>
                  <TableCell className={cn(bodyCell, "truncate")}>
                    {dash(waypoint.place?.display_name || waypoint.place?.name)}
                  </TableCell>
                  <TableCell className={bodyCell}>
                    <AddressCell
                      value={dash(waypoint.place?.street1 || waypoint.place?.full_address)}
                      copyTitle="street"
                    />
                  </TableCell>
                  <TableCell className={bodyCell}>
                    <AddressCell
                      value={placeCityState(waypoint.place)}
                      copyTitle="city and state"
                    />
                  </TableCell>
                  <TableCell className={bodyCell}>
                    {formatScheduled(waypoint.scheduled_start_date, waypoint.scheduled_start_time)}
                  </TableCell>
                  <TableCell className={bodyCell}>
                    {formatScheduled(waypoint.scheduled_end_date, waypoint.scheduled_end_time)}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow className="border-line hover:bg-transparent">
                <TableCell colSpan={6} className={cn(bodyCell, "text-label-tertiary")}>
                  No stops yet
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </GridTable>
      </Band>

      <Band title="Trips">
        <GridTable minWidth="min-w-[900px]">
          <GridTableColGroup widths={tripCols.widths} />
          <TableHeader className="bg-surface-secondary">
            <TableRow className="border-line hover:bg-transparent">
              <ResizableHead onResize={tripCols.startResize("no")}>No</ResizableHead>
              <ResizableHead onResize={tripCols.startResize("tripId")}>Trip ID</ResizableHead>
              <ResizableHead onResize={tripCols.startResize("status")}>Status</ResizableHead>
              <ResizableHead onResize={tripCols.startResize("pickup")}>Pickup</ResizableHead>
              <ResizableHead onResize={tripCols.startResize("deliver")}>Deliver</ResizableHead>
              <ResizableHead onResize={tripCols.startResize("driver")}>Driver</ResizableHead>
              <ResizableHead onResize={tripCols.startResize("truck")}>Truck</ResizableHead>
              <ResizableHead onResize={tripCols.startResize("trailer")}>Trailer</ResizableHead>
              <ResizableHead>Driver gross</ResizableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {trips.length ? (
              trips.map((trip, index) => {
                const stops = waypointsForTrip(waypoints, trip.uuid, load.trip?.uuid);
                const primary = trip.drivers.find((d) => d.is_primary) ?? trip.drivers[0];
                return (
                  <TableRow key={trip.uuid} className="border-line hover:bg-transparent">
                    <TableCell className={bodyCell}>{index + 1}</TableCell>
                    <TableCell className={cn(bodyCell, "truncate")}>
                      {trip.internal_id?.trim() || trip.uuid.slice(0, 8).toUpperCase()}
                    </TableCell>
                    <TableCell className={bodyCell}>
                      {/* The pill is `flex` and would stretch across the cell;
                          a flex row lets it hug its label. */}
                      <div className="flex">
                        <StatusBadge status={trip.trip_status} />
                      </div>
                    </TableCell>
                    <TableCell className={cn(bodyCell, "truncate")}>
                      {placeCity(stops[0])}
                    </TableCell>
                    <TableCell className={cn(bodyCell, "truncate")}>
                      {placeCity(stops[stops.length - 1])}
                    </TableCell>
                    <TableCell className={cn(bodyCell, "truncate")}>
                      {primary ? (
                        <EntityLink href={driverPageHref(primary.uuid)}>{primary.name}</EntityLink>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className={cn(bodyCell, "truncate")}>
                      {trip.truck ? (
                        <EntityLink href={truckPageHref(trip.truck.uuid)}>
                          {trip.truck.truck_number}
                        </EntityLink>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className={cn(bodyCell, "truncate")}>
                      {trip.trailer ? (
                        <EntityLink href={trailerPageHref(trip.trailer.uuid)}>
                          {trip.trailer.trailer_number}
                        </EntityLink>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className={cn(bodyCell, "tabular-nums")}>
                      {trip.gross_amount != null
                        ? formatMoneyExact(Number(trip.gross_amount))
                        : "—"}
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow className="border-line hover:bg-transparent">
                <TableCell colSpan={9} className={cn(bodyCell, "text-label-tertiary")}>
                  No trips yet
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </GridTable>
      </Band>

      <Band title="Special Instructions">
        <GridTable>
          <TableBody>
            {instructions.length ? (
              instructions.map((line, index) => (
                <TableRow key={`${index}-${line}`} className="border-line hover:bg-transparent">
                  <TableCell className={cn(bodyCell, "w-12 text-label-secondary")}>
                    {index + 1}
                  </TableCell>
                  <TableCell className={cn(bodyCell, "h-auto py-2.5 whitespace-normal")}>
                    {line}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow className="border-line hover:bg-transparent">
                <TableCell className={cn(bodyCell, "text-label-tertiary")}>
                  No special instructions
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </GridTable>
      </Band>
    </div>
  );
}
