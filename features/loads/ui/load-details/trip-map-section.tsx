"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { Layer, Marker, Source, type MapMouseEvent, type MapRef } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";

import { cn } from "@/shared/lib/cn";
import { env } from "@/shared/config/env";
import { NORTH_AMERICA_BOUNDS, isInNorthAmerica } from "@/shared/lib/geo";
import { reportMapboxLoadError } from "@/shared/lib/maps-monitoring";
import { useMapboxContainerResize } from "@/shared/hooks";
import { IconAlertTriangle, IconFuel, IconRoute } from "@/shared/ui/icons";
import { BasemapTabs, MapVehicleMarker, useBasemap } from "@/shared/ui/vehicle-map-surface";
import { useTripRouteSegments, type RouteSegmentInput } from "../../hooks";
import {
  DEADHEAD_STATE,
  DEVIATION_STATES,
  deadheadStartCoord,
  TRAIL_COLORS,
  formatDetourDuration,
  formatDetourMiles,
  formatTrailWindow,
  isCredibleTrailMiles,
  type ExcursionCost,
  type OffRouteSegment,
  type TrailLine,
} from "../../model/trip-trail";
import type { Waypoint } from "../../model/types";
import { DetourBadge } from "./detour-badge";
import { MAP_PLATE } from "./map-plate";
import { ROUTE_PROVIDER_LABELS } from "./route-provider";
import {
  formatCheckTime,
  formatCpg,
  formatEtaRemaining,
  formatGallons,
  formatLoadingDuration,
  formatMilesLeft,
  formatMoneyExact,
  formatPositionAge,
  formatRouteMiles,
  formatSpeedFromKph,
  positionAge,
} from "./formatters";

// Design-refresh palette (Figma 3545:63903): the dispatched route is solid
// brand blue; the actual trail dashes the same blue over it; only off-route
// stretches go red. The pin colours, not the line, carry the PU/DEL
// distinction — orange pickups, blue dropoffs (689:9856), the same two
// colours the waypoint cards underneath use for their type labels.
const ROUTE_COLOR = "#1f7bd1"; // --primary; Mapbox paint wants a literal

/**
 * Live traffic and road closures (`mapbox://mapbox.mapbox-traffic-v1`).
 *
 * The Standard basemap has no traffic switch — its `setConfigProperty` list
 * covers labels, 3D and colours only — so this is the tileset added by hand.
 * Its `traffic` source layer carries `congestion` (low/moderate/heavy/severe)
 * and a separate `closed` flag, which is why closures are their own layer
 * rather than a fifth congestion value.
 *
 * The palette is the one every driver already reads on every other traffic
 * map, so it is deliberately NOT the app's route palette. It does share a red
 * with the off-route trail, and the separation is structural rather than
 * chromatic: traffic is drawn beneath the route and the trail, offset to one
 * side, thinner, and only where it is `moderate` or worse — so the trip's own
 * lines always sit on top of it and the road network never turns into a wall
 * of colour.
 */
const TRAFFIC_SOURCE = "mapbox://mapbox.mapbox-traffic-v1";

/**
 * Only the congestion worth reacting to. `low` — the tileset's "moving
 * normally" — is left undrawn on purpose: it is most of the road network most
 * of the time, so painting it green buries the route under a second full map
 * of lines that say nothing a dispatcher would act on. What is left is a plain
 * warn → bad → worst ramp.
 */
const TRAFFIC_CONGESTION = ["moderate", "heavy", "severe"] as const;
const TRAFFIC_COLORS = {
  moderate: "#f0952b", // --accent-orange
  heavy: "#e34848", // --accent-red
  severe: "#8b1a1a", // darker than heavy, so "stopped" outranks "slow"
  closed: "#4b1010", // near-black red — a blocked road is not a slow one
} as const;

/* Untitled UI `truck-01`, at the 23.75×16 viewBox the deadhead marker exports
   it in (Figma 3645:66207). `IconTruck01` is the same glyph, but fixed to its
   own 16-wide box — here it shares a canvas with the motion streaks beside it. */
const TRUCK_01_PATH =
  "M17.0833 4.66667H18.6415C18.8046 4.66667 18.8861 4.66667 18.9628 4.68509C19.0308 4.70142 19.0959 4.72835 19.1555 4.76491C19.2228 4.80613 19.2805 4.86379 19.3958 4.97909L22.1042 7.68758C22.2195 7.80288 22.2772 7.86053 22.3184 7.92781C22.355 7.98746 22.3819 8.05249 22.3982 8.12051C22.4167 8.19724 22.4167 8.27877 22.4167 8.44183V10.3333C22.4167 10.644 22.4167 10.7993 22.3659 10.9218C22.2983 11.0851 22.1685 11.2149 22.0051 11.2826C21.8826 11.3333 21.7273 11.3333 21.4167 11.3333M18.0833 11.3333H17.0833M17.0833 11.3333V4.8C17.0833 4.05326 17.0833 3.6799 16.938 3.39468C16.8102 3.1438 16.6062 2.93982 16.3553 2.81199C16.0701 2.66667 15.6967 2.66667 14.95 2.66667H11.2167C10.4699 2.66667 10.0966 2.66667 9.81135 2.81199C9.56046 2.93982 9.35649 3.1438 9.22866 3.39468C9.08333 3.6799 9.08333 4.05326 9.08333 4.8V10C9.08333 10.7364 9.68029 11.3333 10.4167 11.3333M17.0833 11.3333H14.4167M14.4167 11.3333C14.4167 12.4379 13.5212 13.3333 12.4167 13.3333C11.3121 13.3333 10.4167 12.4379 10.4167 11.3333M14.4167 11.3333C14.4167 10.2288 13.5212 9.33333 12.4167 9.33333C11.3121 9.33333 10.4167 10.2288 10.4167 11.3333M21.4167 11.6667C21.4167 12.5871 20.6705 13.3333 19.75 13.3333C18.8295 13.3333 18.0833 12.5871 18.0833 11.6667C18.0833 10.7462 18.8295 10 19.75 10C20.6705 10 21.4167 10.7462 21.4167 11.6667Z";

const MAPBOX_TOKEN = env.mapboxToken;

/** GeoJSON LineString the backend hands back per route (Routing page preview). */
export interface RouteLineGeometry {
  type: "LineString";
  coordinates: [number, number][];
}

/** One drawable alternative on the Routing page (selected = the active tab). */
export interface RoutePreviewLine {
  geometry: RouteLineGeometry;
  selected: boolean;
}

/** One planned fuelling stop, already reduced to what a pin needs. */
export interface FuelStopPin {
  lat: number;
  lng: number;
  /** Station name — the card's title and the pin's accessible name. */
  name: string;
  /**
   * The plan's instruction to the driver: `fill` buys a tank, `partial` buys
   * just enough to reach a cheaper station. Null when the feed omits it.
   */
  action: string | null;
  /** Best address line the caller has — a street when the feed carries one. */
  address: string;
  /** Route mile this station sits at. */
  routeMiles: number | null;
  gallons: number | null;
  cost: number | null;
  /** Price per gallon — quoted by the feed, or divided out of cost/gallons. */
  pricePerGallon: number | null;
}

/**
 * One road alert — a hazard the driver app's navigator warned about — already
 * reduced to what a pin and its hover card need (`toRoadAlertPins`).
 */
export interface RoadAlertPin {
  /** Stable across live updates: the hover state is keyed by it. */
  key: string;
  lat: number;
  lng: number;
  /** Red pin — a restriction this truck does not clear, an unprotected crossing. */
  critical: boolean;
  /** Passed, or gone quiet: the pin steps back. */
  past: boolean;
  /** "Low clearance" — the card's title and the pin's accessible name. */
  title: string;
  /** "Ahead" / "Reached" / "Passed". */
  stage: string;
  /** The restriction in US units: `Limit 12' 6"`, `Truck 13' 6"`. */
  facts: string[];
  /** When it reached this stage ("Today, 3:00 PM"), then how far ahead it was. */
  meta: string[];
}

/** The driver's live position, already reduced to what a marker needs. */
export interface DriverPin {
  lat: number;
  lng: number;
  /**
   * Degrees clockwise from north, or `null` when the direction is unknown —
   * which draws a plain dot instead of an arrow. An arrow always points
   * somewhere, so pointing it north by default would invent a heading.
   */
  heading: number | null;
  /** The marker's accessible name, e.g. `Driver — Truck 104`. */
  label: string;
  /** Hover line: where the reading puts them, and how old it is. */
  detail: string;
  /** Fresh readings pulse; a stale or undated one is drawn muted and still. */
  stale: boolean;
}

/**
 * Which marker paints (and takes the pointer) over which. Every marker of this
 * map carries one of these as an explicit `zIndex`, because JSX order does NOT
 * decide it: react-map-gl appends a marker's element when the marker MOUNTS,
 * so one that arrives later — a road alert over the socket, a list that
 * answered after the map was up — would otherwise sit on top of the stop pins
 * and the truck that were already there.
 *
 * Always pass it as an object (`style={{ zIndex }}`): `applyReactStyle` skips a
 * falsy style and leaves the previous value on the element.
 */
const MARKER_Z = {
  alertPast: 0,
  alert: 1,
  /* A critical alert is the one the office looks for, so even a passed one
     stays above the ordinary alerts announced at the same spot — a lane-merge
     sign must not cover a low bridge. */
  alertCriticalPast: 2,
  alertCritical: 3,
  fuel: 4,
  excursion: 5,
  deadheadStart: 5,
  stop: 6,
  driver: 7,
  /** A pin whose hover card is open: the card must not be cut by any pin. */
  hovered: 20,
} as const;

const ROUTE_COLOR_SELECTED = ROUTE_COLOR; // active route
/* The other options (Routing page, Figma 5277:92202) — `--label-tertiary`,
   drawn as wide and as opaque as the selected one: they are choices to read,
   not background. Mapbox paint wants a literal. */
const ROUTE_COLOR_ALTERNATE = "#7f9ea0";

/**
 * Attribution tile per routing provider (Figma 2926:75191 / 3011:79309).
 * Keyed by the backend's stored provider id — `RouteProviderRead.name` is
 * documented as "here" | "google", and the same string comes back on the saved
 * route and on a preview.
 */
const PROVIDER_LOGOS: Record<string, { src: string; label: string }> = {
  here: { src: "/logos/here_map_logo.png", label: ROUTE_PROVIDER_LABELS.here },
  google: { src: "/logos/google_map_logo.png", label: ROUTE_PROVIDER_LABELS.google },
};

export interface TripMapSectionProps {
  waypoints: Waypoint[];
  selectedWaypoint: Waypoint | null;
  onSelectWaypoint?: (uuid: string) => void;
  /**
   * When set, draw these exact routes (the backend's per-route GeoJSON) instead
   * of asking Mapbox Directions leg-by-leg — used by the Routing page. The
   * selected one renders blue on top, the alternatives grey-teal underneath,
   * so switching a Route N tab restyles the route. Empty → fall back to legs.
   */
  routeLines?: RoutePreviewLine[];
  /**
   * Which routing provider produced the miles being drawn ("here" | "google"),
   * straight off the API — the saved route on the detail page, the previewed
   * one on the Routing page. Unknown or absent → no tile: the map only ever
   * claims a provider the data actually named.
   */
  provider?: string | null;
  /**
   * Live trip readout for the top-right card (Figma 2932:75245). `speedKph`
   * and `positionAt` come off the truck's telematics snapshot (BAC-338);
   * `milesLeft` / `eta` are the selected stop's own fields, so the card and the
   * stop card underneath always describe the same waypoint. Omit it (the
   * Routing page does) to drop the card.
   */
  status?: {
    /** **km/h** as the API reports it — the card converts (US freight). */
    speedKph: number | null;
    /** When that reading was taken; a stale one is not presented as current. */
    positionAt: string | null;
    milesLeft: number | null;
    eta: string | null;
  } | null;
  /**
   * Where the truck actually drove, already split into one run per
   * `deviation_state` (`buildTrailLines`). Drawn ON TOP of the planned line:
   * dashed and neutral where the two agree, solid and coloured where they do
   * not — the deviation is the gap between them, and neither line alone shows
   * it. Empty/omitted → the map is just the planned route, as before.
   */
  trail?: TrailLine[];
  /** Confirmed off-route stretches, pinned at the point the truck left the line. */
  excursions?: OffRouteSegment[];
  /**
   * What each of them cost, same order — `trailCost().perExcursion`. Figma
   * labels the pin with the price rather than an index (2932:75241), so the
   * map cannot draw its markers without it; omitted, every pill reads `—`.
   */
  excursionCosts?: ExcursionCost[];
  /** Index into `excursions` to fly to, or null for the whole-route framing. */
  focusedExcursion?: number | null;
  onSelectExcursion?: (index: number | null) => void;
  /**
   * Planned fuelling stops for the route being drawn (Routing page, fuel plan
   * on). Pinned on the line they were planned against: the plan's list says
   * what to buy, only the map says whether a stop sits where the driver will
   * already be. Empty/omitted → no fuel pins, which is also the state for a
   * saved route (nothing persists a plan onto the detail map yet).
   */
  fuelStops?: FuelStopPin[];
  /**
   * The stops of a fuel re-plan the dispatcher is previewing before approving
   * it (`proposed[]` of `GET /trips/{uuid}/fuel-plan`). Drawn as outlined
   * pins beside the live ones, which dim while a preview is on — the
   * comparison is "where would the driver fuel instead". Empty/omitted → no
   * preview.
   */
  proposedFuelStops?: FuelStopPin[];
  /**
   * Road alerts raised on the trip being shown, one pin per hazard — smaller
   * than a fuel stop, which is smaller than a stop of the load. Each sits
   * where the truck was when the alert was raised. Empty/omitted → none.
   */
  roadAlerts?: RoadAlertPin[];
  /**
   * Where the driver is right now (Figma 2926:75196) — `driverPosition()` has
   * already picked between the phone-GPS trail and the truck's telematics
   * snapshot. Omitted/null → no pin: the map shows a position only when a feed
   * actually reported one, never a guess at the route's midpoint.
   */
  driver?: DriverPin | null;
  /**
   * Drop the section's own border/radius — for embedding under the Map block's
   * card header (Figma 3545:63903), where the wrapper owns the frame. The
   * dialogs keep the default framed look.
   */
  frameless?: boolean;
  /**
   * The Load info tab's rail thumbnail (Figma 2920:74189): a 226px canvas with
   * the route and pins only — no readout pills, basemap tabs or provider
   * plate, which would cover most of a map that small. Frameless as well: the
   * rail card owns the frame.
   */
  compact?: boolean;
  /**
   * Replaces the canvas height (`h-[340px] min-[1921px]:h-[520px]`) — the
   * Routing page's map card is 280px tall (Figma 5277:92196). Ignored with
   * `compact`, which has its own.
   */
  heightClassName?: string;
  /**
   * The selected stop's check in / loading / check out pill along the bottom
   * edge. On by default; the Routing page lights a stop only to find its pin
   * and leaves the pill out (Figma 5277:92196).
   */
  stopReadout?: boolean;
}

/** The soft drop shadow that lifts a control off the map. */

/**
 * Horizontal readout pill (Figma 3545:63929 / 3545:63942): `label value` cells
 * split by hairlines, hugging its content in one row. The old corner cards
 * stacked the same rows vertically; the redesign lays them along the map edge
 * so they stop covering the route.
 */
function MapPill({
  className,
  items,
}: {
  className?: string;
  items: { label: string; value: React.ReactNode }[];
}) {
  return (
    <div className={cn("pointer-events-none flex items-center gap-0.5 py-2", MAP_PLATE, className)}>
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {index > 0 ? <span aria-hidden className="h-3.5 w-px shrink-0 bg-line" /> : null}
          <span className="flex gap-1.5 px-2 text-xs leading-4 font-medium whitespace-nowrap">
            <span className="text-label-tertiary">{item.label}</span>
            <span className="text-label">{item.value}</span>
          </span>
        </Fragment>
      ))}
    </div>
  );
}

/** One `— label` line of the trail legend: a swatch drawn as the line itself. */
function LegendRow({ color, dashed, label }: { color: string; dashed?: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2 px-2 text-xs leading-4 font-medium text-label">
      <span
        aria-hidden
        className="h-0 w-5 shrink-0 border-t-2"
        style={{ borderColor: color, borderStyle: dashed ? "dashed" : "solid" }}
      />
      {label}
    </div>
  );
}

/**
 * "routes info" — the legend folded behind a hover tooltip (Figma 3545:63894):
 * four line kinds by default, plus the grey "Not computed" row only when the
 * trail actually has un-tracked stretches to explain, and the ELD note only
 * when some of it came from the truck's telematics. Hover reveals, focus does
 * too for keyboards; there is nothing to click.
 */
function RoutesInfoControl({
  showNotComputed,
  showTelematics,
}: {
  showNotComputed: boolean;
  showTelematics: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      // The top row it sits in is inert so the map stays grabbable around the
      // controls; this one hovers, so it takes the pointer back.
      className="pointer-events-auto relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className={cn(
          "flex cursor-default items-center gap-1.5 px-3 py-2 text-xs leading-4 font-medium text-label",
          MAP_PLATE,
        )}
      >
        <IconRoute className="size-4 text-primary" aria-hidden />
        routes info
      </button>
      {open ? (
        <div
          className={cn(
            "absolute top-full left-0 z-10 mt-0.5 flex w-max flex-col gap-0.5 py-1",
            MAP_PLATE,
          )}
        >
          <LegendRow color={ROUTE_COLOR} label="Dispatched route" />
          <LegendRow color={TRAIL_COLORS.on_route} dashed label="Actually drove" />
          <LegendRow color={TRAIL_COLORS.off_route} label="Off route" />
          {/* Figma 3645:66210 labels this row "Dither", which is a slip — the
              line it points at is the empty leg. */}
          <LegendRow color={TRAIL_COLORS.deadhead} label="Deadhead" />
          {showNotComputed ? (
            <LegendRow color={TRAIL_COLORS.unknown} dashed label="Not computed" />
          ) : null}
          {/* ELD pings are ~10 minutes apart, so the line between two of them
              is straight, not the road. No swatch of its own: it qualifies the
              line kinds above rather than being one. */}
          {showTelematics ? (
            <div className="max-w-56 px-2 pt-1 text-xs leading-4 text-label-tertiary">
              Stretches from the truck&apos;s ELD are approximate — pings ~10 min apart.
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * What a fuel pin says when you point at it (Figma 3552:64099) — the station,
 * what the plan tells the driver to do there, where it is, and the four
 * numbers that justify the stop.
 *
 * The square top-left corner is not a rounding slip: it tucks against the pin
 * so the card reads as belonging to *that* station rather than floating over
 * the map, the same trick the trail tooltip uses at the cursor.
 */
function FuelStopCard({ stop, proposed = false }: { stop: FuelStopPin; proposed?: boolean }) {
  /* Figma's row is bare `91.8 mi` — `formatRouteMiles` already carries the
     unit, so nothing prefixes it. Cells drop out rather than render a dash:
     four hairlines around three em-dashes is noise, not information. */
  const cells = [
    stop.routeMiles == null ? null : formatRouteMiles(stop.routeMiles),
    stop.gallons == null ? null : formatGallons(stop.gallons),
    stop.cost == null ? null : formatMoneyExact(stop.cost),
    stop.pricePerGallon == null ? null : formatCpg(stop.pricePerGallon),
  ].filter((cell): cell is string => cell != null);

  return (
    <div
      className={cn(
        "absolute top-[24px] left-[27px] z-10 w-max cursor-default rounded-tl-none p-2",
        "flex flex-col gap-1.5",
        MAP_PLATE,
      )}
    >
      <div className="flex w-full flex-col gap-1">
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-xs leading-4 font-bold whitespace-nowrap text-label">
            {stop.name}
          </span>
          {/* `fill` vs `partial` is the plan's instruction, not a rounding: a
              partial is a deliberate "buy just enough to reach a cheaper
              station", so it keeps the same green/orange split the fuel-plan
              panel gives it. */}
          {stop.action ? (
            <span
              className={cn(
                "flex h-[19px] shrink-0 items-center rounded-md border border-line bg-surface px-1.5 text-xs leading-[18px] font-medium capitalize",
                stop.action === "fill" ? "text-accent-green" : "text-accent-orange",
              )}
            >
              {stop.action}
            </span>
          ) : null}
        </div>
        <span className="text-xs leading-4 font-medium whitespace-nowrap text-label">
          {stop.address}
        </span>
        {proposed ? (
          <span className="text-xs leading-4 font-medium whitespace-nowrap text-label-tertiary">
            Proposed — not sent to the driver yet
          </span>
        ) : null}
      </div>

      {cells.length ? (
        <>
          <span aria-hidden className="h-px w-full bg-line" />
          <span className="flex items-center gap-1.5 text-xs leading-4 font-medium whitespace-nowrap text-label tabular-nums">
            {cells.map((cell, index) => (
              <Fragment key={index}>
                {index > 0 ? <span aria-hidden className="h-3 w-px shrink-0 bg-line" /> : null}
                {cell}
              </Fragment>
            ))}
          </span>
        </>
      ) : null}
    </div>
  );
}

/**
 * Hover card of a road alert pin: what the hazard is and where it stands, the
 * restriction in US units, then when and how far ahead. The fuel card's shell,
 * its offsets retuned to the 20px pin.
 */
function RoadAlertCard({ alert }: { alert: RoadAlertPin }) {
  return (
    <div
      className={cn(
        "absolute top-[16px] left-[19px] z-10 w-max cursor-default rounded-tl-none p-2",
        "flex flex-col gap-1.5",
        MAP_PLATE,
      )}
    >
      <div className="flex w-full flex-col gap-1">
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-xs leading-4 font-bold whitespace-nowrap text-label">
            {alert.title}
          </span>
          <span
            className={cn(
              "flex h-[19px] shrink-0 items-center rounded-md border border-line bg-surface px-1.5 text-xs leading-[18px] font-medium",
              alert.past
                ? "text-label-secondary"
                : alert.critical
                  ? "text-accent-red"
                  : "text-accent-orange",
            )}
          >
            {alert.stage}
          </span>
        </div>
        {alert.critical ? (
          <span className="text-xs leading-4 font-medium whitespace-nowrap text-accent-red">
            Critical
          </span>
        ) : null}
        {alert.facts.length ? (
          <span className="text-xs leading-4 font-medium whitespace-nowrap text-label">
            {alert.facts.join(" · ")}
          </span>
        ) : null}
      </div>

      {alert.meta.length ? (
        <>
          <span aria-hidden className="h-px w-full bg-line" />
          <span className="flex items-center gap-1.5 text-xs leading-4 font-medium whitespace-nowrap text-label tabular-nums">
            {alert.meta.map((cell, index) => (
              <Fragment key={index}>
                {index > 0 ? <span aria-hidden className="h-3 w-px shrink-0 bg-line" /> : null}
                {cell}
              </Fragment>
            ))}
          </span>
        </>
      ) : null}
    </div>
  );
}

/**
 * Where the empty leg began (Figma 3645:66183) — a grey disc with a truck
 * driving out of it.
 *
 * Without it the deadhead line simply starts in open country with nothing to
 * say why, which is what it looked like on screen. The disc takes the same
 * `--label-tertiary` as the line it heads, so the mark and its line read as one
 * object rather than two greys that happen to touch.
 *
 * The three streaks behind the truck are the designer's, not part of the
 * Untitled UI glyph — plain lines, drawn at the exported coordinates. They are
 * why the marker says "started driving" rather than "a truck is parked here".
 * `overflow-hidden` on the disc clips them exactly as the design does.
 */
function DeadheadStartMarker() {
  return (
    <span
      aria-hidden
      className="flex size-7 items-center justify-center overflow-hidden rounded-full bg-label-tertiary shadow-md"
    >
      <svg viewBox="0 0 23.75 16" className="h-4 w-[23px]" fill="none">
        <path
          d={TRUCK_01_PATH}
          stroke="white"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Motion streaks, longest in the middle — Vector 16/17/18. */}
        <path d="M3.25 5H6.25" stroke="white" strokeWidth={1.5} strokeLinecap="round" />
        <path d="M0.75 8L5.75 8" stroke="white" strokeWidth={1.5} strokeLinecap="round" />
        <path d="M3.75 11H6.75" stroke="white" strokeWidth={1.5} strokeLinecap="round" />
      </svg>
    </span>
  );
}

/**
 * The Speed row. Two things the number alone cannot say (BAC-338): the API
 * reports km/h and this board is US
 * freight, and telematics refreshes on a ~10-minute beat, so a reading is
 * routinely minutes old — at highway speed nine minutes is about ten miles.
 *
 * A stale or undated reading is greyed rather than dropped: it is still the
 * last thing we know, it just is not a claim about now. Figma gives the card
 * three rows and no room for a fourth, so the age lives in the title.
 */
function TelematicsSpeed({
  speedKph,
  positionAt,
}: {
  speedKph: number | null;
  positionAt: string | null;
}) {
  /* Re-read on mount only. The card already re-renders every second for the
     ETA countdown, and a reading does not silently become fresh — it only ages
     across the 15-minute line, which one more tick would catch anyway. */
  const nowMs = Date.now();
  const age = positionAge(positionAt, nowMs);
  const stale = age !== "fresh" && speedKph != null;

  return (
    <span
      className={cn(stale && "text-label-tertiary")}
      title={
        stale
          ? age === "unknown"
            ? "The feed gave no timestamp — this reading's age is unknown"
            : `Last reading ${formatPositionAge(positionAt, nowMs)}`
          : undefined
      }
    >
      {formatSpeedFromKph(speedKph)}
    </span>
  );
}

/**
 * The ETA row, isolated so its per-second tick re-renders three words instead
 * of the whole Mapbox canvas.
 */
function EtaCountdown({ eta }: { eta: string | null }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!eta) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [eta]);

  return <>{formatEtaRemaining(eta, nowMs)}</>;
}

interface MappedPoint {
  waypoint: Waypoint;
  lng: number;
  lat: number;
  /**
   * Position in the FULL waypoint list, not in the geocoded subset.
   *
   * A stop the catalogue never geocoded gets no pin, so counting the pins
   * renumbers everything after it: the card under the map would say 3 while its
   * pin said 2. The number has to name the same stop on both surfaces.
   */
  index: number;
}

function mapPoints(waypoints: Waypoint[]): MappedPoint[] {
  const points: MappedPoint[] = [];
  waypoints.forEach((waypoint, index) => {
    const lat = Number(waypoint.place?.latitude);
    const lng = Number(waypoint.place?.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      points.push({ waypoint, lat, lng, index });
    }
  });
  return points;
}

export function TripMapSection(props: TripMapSectionProps) {
  const { waypoints, selectedWaypoint, onSelectWaypoint, routeLines, provider, status } = props;
  const { trail, excursions, excursionCosts, focusedExcursion = null, onSelectExcursion } = props;
  const {
    fuelStops,
    proposedFuelStops,
    roadAlerts,
    driver,
    frameless = false,
    compact = false,
  } = props;
  const canvasHeight = compact
    ? "h-[226px]"
    : (props.heightClassName ?? "h-[340px] min-[1921px]:h-[520px]");
  const previewingProposal = (proposedFuelStops ?? []).length > 0;
  const previewLines = useMemo(
    () => (routeLines ?? []).filter((line) => line.geometry.coordinates.length > 1),
    [routeLines],
  );
  const hasRouteOverride = previewLines.length > 0;
  const mapRef = useRef<MapRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  /* Map ⇄ Satellite (the top-right tabs) — state, style and the Standard
     style's theme sync all come from the shared hook. */
  const { basemap, setBasemap, mapStyle } = useBasemap(mapRef);

  /* Set once the dispatcher pans or zooms by hand — after that the map is
     theirs, and a container resize must not yank the camera back. */
  const userMovedRef = useRef(false);
  /* The fit, held in a ref so the attach callback below can stay stable. */
  const fitRef = useRef<(duration?: number) => void>(() => {});

  /* Mapbox only tracks window resizes; the sidebar collapse changes the
     container width, so the canvas needs explicit resizing (flicker-free).
     Re-fit once it settles: the canvas is CSS-stretched to the wrapper while a
     size change is in flight, so a camera fitted before that is off by exactly
     the stretch. */
  useMapboxContainerResize(mapRef, containerRef, !mapFailed, () => {
    if (!userMovedRef.current) fitRef.current(0);
  });

  /**
   * `reuseMaps` hands a second mount (a dialog) the instance a previous one
   * built — and react-map-gl does NOT re-fire `onLoad` for a reused map, while
   * the fit effect below may already have run against a still-null ref. So the
   * map arriving is itself the trigger: whichever of the two happens last, the
   * route gets framed exactly once.
   */
  const attachMap = useCallback((instance: MapRef | null) => {
    mapRef.current = instance;
    if (instance) fitRef.current(0);
  }, []);

  const points = useMemo(() => mapPoints(waypoints), [waypoints]);

  const segmentInputs = useMemo<RouteSegmentInput[]>(
    () =>
      // The backend already handed us the whole route — skip the per-leg Mapbox
      // Directions calls entirely.
      hasRouteOverride
        ? []
        : points.slice(0, -1).map((from, i) => {
            const to = points[i + 1]!;
            return {
              from: { lng: from.lng, lat: from.lat },
              to: { lng: to.lng, lat: to.lat },
            };
          }),
    [points, hasRouteOverride],
  );

  const segments = useTripRouteSegments(segmentInputs);

  const routeData = useMemo(() => {
    if (hasRouteOverride) {
      // Draw alternates first so the selected route paints on top of them.
      const ordered = [...previewLines].sort((a, b) => Number(a.selected) - Number(b.selected));
      return {
        type: "FeatureCollection" as const,
        features: ordered.map((line) => ({
          type: "Feature" as const,
          properties: {
            color: line.selected ? ROUTE_COLOR_SELECTED : ROUTE_COLOR_ALTERNATE,
            selected: line.selected,
          },
          geometry: { type: "LineString" as const, coordinates: line.geometry.coordinates },
        })),
      };
    }
    if (segments.length === 0) return null;
    return {
      type: "FeatureCollection" as const,
      features: segments.map((seg) => ({
        type: "Feature" as const,
        properties: { color: ROUTE_COLOR },
        geometry: { type: "LineString" as const, coordinates: seg.coordinates },
      })),
    };
  }, [hasRouteOverride, previewLines, segments]);

  /* The actual trail, one feature per run of `deviation_state`. `deviation`
     drives the layer split rather than a data-driven dash pattern, which
     Mapbox does not support: matched stretches draw dashed so the green
     planned line reads through them, excursions draw solid on top. */
  const trailData = useMemo(() => {
    if (!trail?.length) return null;
    return {
      type: "FeatureCollection" as const,
      features: trail.map((line, index) => ({
        type: "Feature" as const,
        properties: {
          color: line.color,
          deviation: DEVIATION_STATES.includes(line.state),
          deadhead: line.state === DEADHEAD_STATE,
          // Ties a hovered feature back to its `TrailLine` for the tooltip.
          runIndex: index,
        },
        geometry: { type: "LineString" as const, coordinates: line.coordinates },
      })),
    };
  }, [trail]);

  /* Which fuel pin is showing its card (Figma 3552:64099). Hover opens it and
     focus does too, so it is reachable without a pointer. */
  const [hoveredFuelStop, setHoveredFuelStop] = useState<number | null>(null);
  /* The same for a road alert pin — by the hazard's key, not its index: the
     list changes under the pointer as live alerts arrive. */
  const [hoveredRoadAlert, setHoveredRoadAlert] = useState<string | null>(null);

  /* Hover on a trail run (Figma 3552:64035): the run under the cursor thickens
     and a tooltip pins to the pointer with its miles, duration and window. */
  const [trailHover, setTrailHover] = useState<{
    x: number;
    y: number;
    runIndex: number;
  } | null>(null);

  const handleTrailMouseMove = useCallback(
    (event: MapMouseEvent) => {
      const runIndex = event.features?.[0]?.properties?.runIndex;
      if (typeof runIndex === "number" && trail?.[runIndex]) {
        setTrailHover({ x: event.point.x, y: event.point.y, runIndex });
      } else {
        setTrailHover(null);
      }
    },
    [trail],
  );

  /* -1 never matches a real run index, so "nothing hovered" needs no branch in
     the layer filters below. */
  const hoveredRunIndex = trailHover?.runIndex ?? -1;
  const hoveredLine = trailHover ? (trail?.[trailHover.runIndex] ?? null) : null;
  const hoveredWindow = hoveredLine
    ? formatTrailWindow(hoveredLine.startedAt, hoveredLine.endedAt)
    : null;

  const initialViewState = useMemo(() => {
    if (points.length === 0) {
      // Center of the US as a neutral fallback.
      return { longitude: -97, latitude: 38, zoom: 3.2 };
    }
    if (points.length === 1) {
      return { longitude: points[0]!.lng, latitude: points[0]!.lat, zoom: 9 };
    }
    const lngs = points.map((p) => p.lng);
    const lats = points.map((p) => p.lat);
    return {
      longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
      latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
      zoom: 5,
    };
  }, [points]);

  /* Frame the route: the drawn line when we have one, so an alternate that
     bulges past the endpoints stays fully in view; otherwise the waypoints.
     With alternatives it frames the union of them all, so switching a Route N
     tab doesn't jump the camera. */
  /* The trail's own extent, so the camera frames what it draws. Measuring the
     waypoints alone quietly hid the empty leg: a deadhead run starts wherever
     the truck was at dispatch, which is by definition NOT a waypoint of this
     trip and can be a state away.

     Junk is dropped against the camera's OWN bounds, not against the lat/lon
     range. A previous version filtered `|lat| <= 90 && |lng| <= 180`, which is
     true of every real GPS reading AND of the null-island (0, 0) fix it was
     written to catch — so it dropped nothing. A coordinate the camera is not
     allowed to show has no business widening the box it is shown in. */
  const trailCoords = useMemo(
    () =>
      (trail ?? [])
        .flatMap((line) => line.coordinates)
        .filter(([lng, lat]) => isInNorthAmerica(lng, lat)),
    [trail],
  );

  /* The trail's extent as four PRIMITIVES, not an array identity.
     `trailCoords` is rebuilt on every websocket fix — the realtime handler
     gives `points` a new identity per GPS ping — so depending on it directly
     re-created `fitToRoute` a couple of times a second, and the effect watching
     `fitToRoute` re-framed the camera each time; a dispatcher could not hold a
     zoom on a moving truck.

     `fitBounds` only ever needs the extremes, so the corners are all that is
     passed along, rounded to ~1 km: the numbers then change only when the trail
     actually grows past its old edge, which is the sole thing the framing cares
     about. Primitives rather than a memoised array so the dependency is honest
     — the callback really does read these four values. */
  /* The first vertex of the first deadhead run — where the truck set off empty.
     Taken from the run rather than from `deadhead.started_at` because the
     summary carries a timestamp, not a position, and this is the same geometry
     the grey line is drawn from, so mark and line can never disagree. */
  const deadheadStart = useMemo(() => deadheadStartCoord(trail ?? []), [trail]);

  const [trailWest, trailSouth, trailEast, trailNorth] = useMemo(() => {
    let west = Infinity;
    let south = Infinity;
    let east = -Infinity;
    let north = -Infinity;
    for (const [lng, lat] of trailCoords) {
      if (lng < west) west = lng;
      if (lng > east) east = lng;
      if (lat < south) south = lat;
      if (lat > north) north = lat;
    }
    const round = (n: number) => (Number.isFinite(n) ? Number(n.toFixed(2)) : Number.NaN);
    return [round(west), round(south), round(east), round(north)] as const;
  }, [trailCoords]);

  const fitToRoute = useCallback(
    (duration = 400) => {
      const map = mapRef.current;
      const overrideCoords = previewLines.flatMap((line) => line.geometry.coordinates);
      /* A previewed route is the subject on its own — the Routing page frames
         the option being compared, not where the truck has been. */
      const hasTrailBox = Number.isFinite(trailWest) && Number.isFinite(trailSouth);
      const framed: [number, number][] = hasRouteOverride
        ? overrideCoords
        : [
            ...points.map((p): [number, number] => [p.lng, p.lat]),
            ...(hasTrailBox
              ? ([
                  [trailWest, trailSouth],
                  [trailEast, trailNorth],
                ] as [number, number][])
              : []),
          ];
      const lngs = framed.map((c) => c[0]);
      const lats = framed.map((c) => c[1]);
      if (!map || lngs.length === 0) return;
      /* Measure the canvas first. `reuseMaps` hands a dialog the instance the
         page was using, so it still carries the page map's width until it is
         told otherwise — and a fit computed against a canvas twice as wide
         picks a zoom twice too close, which is what pushed the pickup and
         dropoff pins off the edges. */
      map.resize();
      if (lngs.length === 1) {
        map.easeTo({ center: [lngs[0]!, lats[0]!], zoom: 9, duration });
        return;
      }
      /* Generous padding, and one zoom level held back: the frame is what the
         route is read in, and a line pinned to the glass reads as a line that
         continues past it. */
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: 64, duration, maxZoom: 10 },
      );
    },
    [points, hasRouteOverride, previewLines, trailWest, trailSouth, trailEast, trailNorth],
  );

  fitRef.current = fitToRoute;

  /* What the camera is currently framing: this trip's stops, or the route
     option on show on the Routing page. A manual pan is a decision about THIS
     subject — switch trip tabs and the old decision is meaningless, so it is
     forgotten and the new route gets framed. Without this reset the pan guard
     below outlives its subject: the component survives a tab change (no key on
     the map block), so one pan on trip 1 left trip 2 opening off-screen with no
     recenter control to recover with. */
  const framingSubject = useMemo(
    () =>
      [
        points.map((p) => p.waypoint.uuid).join(","),
        previewLines
          .map((line) => `${line.selected}:${line.geometry.coordinates.length}`)
          .join("|"),
      ].join("~"),
    [points, previewLines],
  );

  /* Declared BEFORE the fit effect so it lands first in the same commit — the
     reset has to be visible to the guard that reads it. */
  useEffect(() => {
    userMovedRef.current = false;
  }, [framingSubject]);

  /* Re-fit whenever the route changes (edit-mode place preview swaps points;
     the Routing page swaps the whole geometry per Route N tab).

     Not once the dispatcher has moved the map themselves — within one subject.
     `userMovedRef` is set by a gesture-driven `onMoveStart` and already guards
     the resize path; it belongs here too, because the alternative is the camera
     arguing with the person using it every time the trail grows past its edge. */
  useEffect(() => {
    if (userMovedRef.current) return;
    fitToRoute();
  }, [fitToRoute]);

  /* Fly to an excursion the dispatcher picked in the off-route list, and back
     out to the whole route when they clear it. Kept out of the fit-bounds
     effect above so switching rows does not re-run the route framing, and
     skipped on mount so an already-selected row does not steal the opening
     view from the route itself. */
  const lastFocusRef = useRef<number | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || focusedExcursion === lastFocusRef.current) return;
    const previous = lastFocusRef.current;
    lastFocusRef.current = focusedExcursion;

    const segment = focusedExcursion === null ? null : excursions?.[focusedExcursion];
    if (!segment) {
      // Nothing focused any more — refit the route, unless nothing ever was.
      if (previous === null) return;
      const lngs = points.map((p) => p.lng);
      const lats = points.map((p) => p.lat);
      if (lngs.length < 2) return;
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: 48, duration: 500, maxZoom: 11 },
      );
      return;
    }

    const lngs = [segment.start_lon, segment.end_lon];
    const lats = [segment.start_lat, segment.end_lat];
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      // An excursion that started and ended in the same spot (a truck parked
      // off route) collapses to a point — the padding is what keeps that
      // fitBounds from zooming to the maximum.
      { padding: 120, duration: 600, maxZoom: 13 },
    );
  }, [focusedExcursion, excursions, points]);

  /* Provider attribution, bottom-right (Figma 689:9858). Sits above the tint
     and is inert to clicks — it labels the route, it is not a control. */
  const providerLogo = PROVIDER_LOGOS[provider?.trim().toLowerCase() ?? ""] ?? null;
  const providerBadge = providerLogo ? (
    <div
      title={providerLogo.label}
      /* White in BOTH themes on purpose — this is the one place a surface token
         is wrong. The logos are fixed-colour rasters (HERE is a near-black
         wordmark on transparent), so a dark plate would erase them, and the
         map tiles underneath keep their own colours in dark mode anyway. */
      /* 32px square — the height of the readout pills along the map's edges,
         so the attribution sits in the same rank as the rest of the chrome
         instead of out-weighing it (Figma 3545:63913). */
      className="pointer-events-none absolute right-1 bottom-1 flex size-8 items-center justify-center rounded-[10px] bg-white p-1"
    >
      {/* `unoptimized`: the sources are 96px / 90px PNGs for a 24px box and
          only ~6 KB each, so shipping them whole keeps the glyph crisp at
          every DPR. The optimizer would instead re-encode to a lossy WebP and
          cap the srcset at 2×, which is what made these look washed out. */}
      <Image src={providerLogo.src} alt={providerLogo.label} width={24} height={24} unoptimized />
    </div>
  ) : null;

  /* Top-left row (Figma 3545:63903): the trip readout pill, then "routes info"
     right beside it. The pill renders whenever the caller passes a status at
     all, dashes included — one that vanished until tracking woke up would just
     read as a missing feature (the page withholds `status` on a load with no
     trip); "routes info" appears only once there is a trail to explain, its
     grey legend row only when part of the trail predates deviation tracking. */
  const trailStates = new Set((trail ?? []).map((line) => line.state));
  /* No longer conditional: the traffic switch is always available, and this
     row only ever renders in the branch below where the map itself is up. */
  const topLeftControls = (
    // `overflow-hidden`: in the load page's narrow map column the readout pill
    // is wider than the room the basemap tabs leave it. Clipping keeps the
    // control reachable; sliding under it would hide the thing you click.
    <div className="flex min-w-0 flex-wrap items-start gap-1 overflow-hidden">
      {status ? (
        <MapPill
          items={[
            {
              label: "Speed:",
              value: <TelematicsSpeed speedKph={status.speedKph} positionAt={status.positionAt} />,
            },
            { label: "Miles left:", value: formatMilesLeft(status.milesLeft) },
            { label: "ETA:", value: <EtaCountdown eta={status.eta} /> },
          ]}
        />
      ) : null}
      {trailData ? (
        <RoutesInfoControl
          showNotComputed={trailStates.has("unknown")}
          showTelematics={(trail ?? []).some((line) => line.telematics)}
        />
      ) : null}
    </div>
  );

  /* Basemap tabs (Figma 3545:63913, top-right). The shared segmented control
     carries the tablist semantics and the sliding pill; the plate shadow is
     what keeps it legible over imagery. */
  const topRightControls = <BasemapTabs value={basemap} onValueChange={setBasemap} />;

  /* One row across the top, so the readouts wrap instead of sliding under the
     basemap tabs when the map is narrow (the load page's column). The row
     itself is inert — only the controls inside take the pointer. */
  const topControls = (
    <div className="pointer-events-none absolute top-1 right-1 left-1 z-10 flex items-start justify-between gap-1">
      {topLeftControls}
      {topRightControls}
    </div>
  );

  const overlay = (
    <AnimatePresence mode="wait" initial={false}>
      {selectedWaypoint && props.stopReadout !== false ? (
        <motion.div
          key={selectedWaypoint.uuid}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="absolute bottom-1 left-1"
        >
          <MapPill
            items={[
              { label: "check in:", value: formatCheckTime(selectedWaypoint.check_in) },
              {
                label: "Loading:",
                value: formatLoadingDuration(selectedWaypoint.check_in, selectedWaypoint.check_out),
              },
              { label: "check out:", value: formatCheckTime(selectedWaypoint.check_out) },
            ]}
          />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  /* Trail hover tooltip (Figma 3552:64035): pinned at the pointer, square
     top-left corner marking the anchor. `pointer-events-none` so it never
     steals the hover it is describing. */
  const trailTooltip =
    hoveredLine && trailHover ? (
      <div
        className={cn(
          "pointer-events-none absolute z-20 flex items-center gap-2 rounded-tl-none p-2 text-xs leading-4 font-medium text-label",
          MAP_PLATE,
        )}
        style={{ left: trailHover.x + 10, top: trailHover.y + 10 }}
      >
        {/* Same guard the empty-miles figure uses. A legacy fix that teleports
            across the country makes this run's summed distance — and the hours
            derived from its timestamps — absurd, and quoting it here while the
            strip hides it would leave two numbers disagreeing about one drive. */}
        <span className="whitespace-nowrap">
          {isCredibleTrailMiles(hoveredLine.miles)
            ? formatDetourMiles(hoveredLine.miles)
            : "distance not usable"}
          {isCredibleTrailMiles(hoveredLine.miles) && hoveredLine.durationS != null
            ? ` (${formatDetourDuration(hoveredLine.durationS)})`
            : null}
        </span>
        {/* Straight lines between ~10-minute ELD pings: the distance above
            undercounts the road the truck actually took. */}
        {hoveredLine.telematics ? (
          <>
            <span aria-hidden className="h-3.5 w-px shrink-0 bg-line" />
            <span className="whitespace-nowrap text-label-tertiary">ELD, approximate</span>
          </>
        ) : null}
        {hoveredWindow ? (
          <>
            <span aria-hidden className="h-3.5 w-px shrink-0 bg-line" />
            <span className="whitespace-nowrap">{hoveredWindow}</span>
          </>
        ) : null}
      </div>
    ) : null;

  if (!MAPBOX_TOKEN || mapFailed) {
    return (
      <div
        className={cn(
          "trip-map relative overflow-hidden bg-surface-tertiary",
          canvasHeight,
          !frameless && !compact && "rounded-xl border border-line",
        )}
      >
        <div className="flex h-full items-center justify-center">
          <span className="text-sm text-label-tertiary">
            {MAPBOX_TOKEN
              ? "Map is temporarily unavailable"
              : "Set NEXT_PUBLIC_MAPBOX_TOKEN to enable the map"}
          </span>
        </div>
        {compact ? null : overlay}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "trip-map mapbox-fluid-canvas relative overflow-hidden bg-surface-tertiary",
        canvasHeight,
        !frameless && !compact && "rounded-xl border border-line",
      )}
    >
      <Map
        ref={attachMap}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={initialViewState}
        mapStyle={mapStyle}
        projection="mercator"
        maxBounds={NORTH_AMERICA_BOUNDS}
        minZoom={2.5}
        attributionControl={false}
        reuseMaps
        /* Trail hover: only the trail layers are interactive; everything else
           (route line, tiles) passes clicks/hovers through as before. */
        /* The hover layer has to be interactive too — the hovered run moves
           OUT of `trip-trail-matched` into it, and a layer the pointer is over
           but that is not listed would end the hover it just started. */
        interactiveLayerIds={
          trailData
            ? [
                "trip-trail-matched",
                "trip-trail-matched-hover",
                "trip-trail-deadhead",
                "trip-trail-deviation",
              ]
            : undefined
        }
        cursor={trailHover ? "pointer" : "auto"}
        onMouseMove={trailData ? handleTrailMouseMove : undefined}
        onMouseOut={trailData ? () => setTrailHover(null) : undefined}
        onLoad={() => fitToRoute(0)}
        /* Only a real gesture counts — a camera move we make ourselves carries
           no `originalEvent`, and must not look like the dispatcher taking the
           wheel. react-map-gl's event type omits the field mapbox actually
           sends, hence the narrow cast. */
        onMoveStart={(e) => {
          if ((e as { originalEvent?: unknown }).originalEvent) userMovedRef.current = true;
        }}
        onError={(e) => {
          // Tile hiccups after the style is up are non-fatal; a failure before
          // the style ever loaded (bad token, blocked network, no WebGL) means
          // the map will stay blank — swap to the fallback instead.
          if (!mapRef.current?.isStyleLoaded()) {
            reportMapboxLoadError("trip-map", e.error);
            setMapFailed(true);
          }
        }}
      >
        {/* Added FIRST so it paints beneath the dispatched route and the trail:
            traffic is the road's condition, the lines are this trip, and the
            trip must never be buried under it. */}
        <Source id="mapbox-traffic" type="vector" url={TRAFFIC_SOURCE}>
          <Layer
            id="mapbox-traffic-congestion"
            type="line"
            source-layer="traffic"
            filter={[
              "all",
              /* Closures get their own layer below — a blocked road is not
                 the far end of a slowness scale. */
              ["!=", ["get", "closed"], "yes"],
              /* Drops free-flowing roads AND segments with no reading at all,
                 so the layer draws only what it actually knows is slow. */
              ["match", ["get", "congestion"], [...TRAFFIC_CONGESTION], true, false],
            ]}
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": [
                "match",
                ["get", "congestion"],
                "moderate",
                TRAFFIC_COLORS.moderate,
                "heavy",
                TRAFFIC_COLORS.heavy,
                "severe",
                TRAFFIC_COLORS.severe,
                // Unreachable — the filter already dropped everything else.
                "rgba(0,0,0,0)",
              ],
              /* Offset to one side, as Mapbox's own traffic styles do: the two
                 directions of a road share one geometry here, and drawn centred
                 they would sit on top of each other and on our route line. */
              "line-offset": ["interpolate", ["linear"], ["zoom"], 8, 1, 16, 4],
              "line-width": ["interpolate", ["linear"], ["zoom"], 8, 1.5, 16, 5],
              "line-opacity": 0.85,
            }}
          />
          <Layer
            id="mapbox-traffic-closed"
            type="line"
            source-layer="traffic"
            filter={["==", ["get", "closed"], "yes"]}
            layout={{ "line-cap": "butt", "line-join": "round" }}
            paint={{
              "line-color": TRAFFIC_COLORS.closed,
              "line-width": ["interpolate", ["linear"], ["zoom"], 8, 2, 16, 6],
              /* Broken on purpose — a dashed near-black line reads as "this
                 road is cut", where any solid colour reads as "this road is
                 busy". The difference is the whole point of the layer. */
              "line-dasharray": [1, 1],
            }}
          />
        </Source>

        {routeData ? (
          <Source id="trip-route" type="geojson" data={routeData}>
            <Layer
              id="trip-route-line"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": ["get", "color"],
                // Preview routes (selected or not) are 4px and near-solid —
                // Figma tells them apart by colour alone; leg segments (no
                // `selected` prop) keep the original 3 / 0.85.
                "line-width": ["case", ["has", "selected"], 4, 3],
                "line-opacity": ["case", ["has", "selected"], 0.9, 0.85],
              }}
            />
          </Source>
        ) : null}

        {trailData ? (
          <Source id="trip-trail" type="geojson" data={trailData}>
            {/* Where the truck matched the line: dashed, so the planned route
                underneath stays visible through it — every run except the one
                under the cursor, which the solid layer below draws instead. */}
            <Layer
              id="trip-trail-matched"
              type="line"
              filter={[
                "all",
                ["!", ["get", "deviation"]],
                ["!", ["get", "deadhead"]],
                ["!=", ["get", "runIndex"], hoveredRunIndex],
              ]}
              layout={{ "line-cap": "butt", "line-join": "round" }}
              paint={{
                "line-color": ["get", "color"],
                "line-width": 2.5,
                "line-opacity": 0.9,
                "line-dasharray": [2, 1.6],
              }}
            />
            {/* The hovered run, drawn plain and twice as thick (Figma
                3552:64036): the dashes are there to let the planned line read
                through, and the moment a run is the one being asked about that
                stops being worth the broken shape — colour alone carries which
                kind of run it is.

                A second layer rather than a `case` on the first: Mapbox's
                `line-dasharray` takes constants and zoom expressions only, so
                it cannot be switched per feature. Splitting on `filter`, which
                can, is the way to say "this one run is solid". */}
            <Layer
              id="trip-trail-matched-hover"
              type="line"
              filter={[
                "all",
                ["!", ["get", "deviation"]],
                ["!", ["get", "deadhead"]],
                ["==", ["get", "runIndex"], hoveredRunIndex],
              ]}
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": ["get", "color"],
                "line-width": 5,
                "line-opacity": 0.9,
              }}
            />
            {/* The empty leg (`docs/guides/load-map-layers.md`): solid grey, drawn
                before the loaded trail so the freight always reads on top.
                Solid rather than dashed because the legend swatch is
                (Figma 3645:66209) — and because the trail's own dashes already
                mean "actually drove", which would say the wrong thing here. */}
            <Layer
              id="trip-trail-deadhead"
              type="line"
              filter={["get", "deadhead"]}
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": ["get", "color"],
                "line-width": ["case", ["==", ["get", "runIndex"], hoveredRunIndex], 5, 2.5],
                "line-opacity": 0.9,
              }}
            />
            {/* Where it did not: solid and thicker, painted last so an
                excursion is never hidden under the route it left. */}
            <Layer
              id="trip-trail-deviation"
              type="line"
              filter={["get", "deviation"]}
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": ["get", "color"],
                "line-width": ["case", ["==", ["get", "runIndex"], hoveredRunIndex], 6, 4.5],
              }}
            />
          </Source>
        ) : null}

        {(excursions ?? []).map((segment, index) => {
          const focused = index === focusedExcursion;
          return (
            <Marker
              key={`${segment.started_at}-${index}`}
              longitude={segment.start_lon}
              latitude={segment.start_lat}
              anchor="center"
              style={{ zIndex: MARKER_Z.excursion }}
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                onSelectExcursion?.(focused ? null : index);
              }}
            >
              {/* Figma marks a wrong turn with its price, not with a numbered
                  dot (2932:75241) — the same pill the panel puts on this
                  excursion's row, which is what pairs the two without a
                  legend. The solid red plate carries itself over the tiles, so
                  it needs no outline; only the focused one pulses. */}
              <button
                type="button"
                aria-label={`Off-route excursion ${index + 1}`}
                aria-pressed={focused}
                className="relative flex items-center justify-center"
              >
                {focused ? (
                  <span
                    className="absolute inset-0 rounded-[12px] bg-accent-red opacity-30 animate-ping"
                    style={{ animationDuration: "2s" }}
                  />
                ) : null}
                <DetourBadge
                  cost={excursionCosts?.[index]}
                  className={cn("relative tabular-nums transition", focused && "scale-110")}
                />
              </button>
            </Marker>
          );
        })}

        {/* Road alerts sit under everything else — fuel, stops, the truck:
            they are the smallest pins and the least permanent thing on the
            map. That is `MARKER_Z`'s doing, not this position in the JSX: an
            alert that arrives live mounts after the pins it must stay under.
            Among themselves the critical one still ahead is on top. */}
        {(roadAlerts ?? []).map((alert) => (
          <Marker
            key={alert.key}
            longitude={alert.lng}
            latitude={alert.lat}
            anchor="center"
            style={{
              zIndex:
                hoveredRoadAlert === alert.key
                  ? MARKER_Z.hovered
                  : alert.critical
                    ? alert.past
                      ? MARKER_Z.alertCriticalPast
                      : MARKER_Z.alertCritical
                    : alert.past
                      ? MARKER_Z.alertPast
                      : MARKER_Z.alert,
            }}
          >
            <span
              className="relative flex size-5 items-center justify-center"
              onMouseEnter={() => setHoveredRoadAlert(alert.key)}
              onMouseLeave={() => setHoveredRoadAlert((open) => (open === alert.key ? null : open))}
            >
              <button
                type="button"
                aria-label={[
                  `${alert.critical ? "Critical road alert" : "Road alert"}: ${alert.title}`,
                  alert.stage,
                  ...alert.facts,
                  ...alert.meta,
                ].join(", ")}
                aria-expanded={hoveredRoadAlert === alert.key}
                onFocus={() => setHoveredRoadAlert(alert.key)}
                onBlur={() => setHoveredRoadAlert((open) => (open === alert.key ? null : open))}
                className={cn(
                  "flex size-5 cursor-default items-center justify-center rounded-full text-white shadow-md ring-2 ring-white transition-opacity",
                  alert.critical ? "bg-accent-red" : "bg-label-secondary",
                  alert.past && hoveredRoadAlert !== alert.key && "opacity-50",
                )}
              >
                <IconAlertTriangle className="size-3" />
              </button>
              {hoveredRoadAlert === alert.key ? <RoadAlertCard alert={alert} /> : null}
            </span>
          </Marker>
        ))}

        {[
          ...(fuelStops ?? []).map((stop) => ({ stop, proposed: false })),
          ...(proposedFuelStops ?? []).map((stop) => ({ stop, proposed: true })),
        ].map(({ stop, proposed }, index) => (
          <Marker
            key={`${proposed ? "proposed" : "live"}-${stop.name}-${stop.lat}-${stop.lng}-${index}`}
            longitude={stop.lng}
            latitude={stop.lat}
            anchor="center"
            /* Markers are DOM siblings, so a station drawn later would paint
               over an open card. Lifting only the hovered one keeps the card
               whole without reordering anything; at rest it stays under the
               stop pins and the truck (`MARKER_Z`).

               Always an object, never `undefined`: react-map-gl applies marker
               styles with `applyReactStyle`, which early-returns on a falsy
               style. Passing `undefined` on un-hover therefore left the raised
               z-index on the element for the life of the map, and the fuel pin
               went on covering the stop pin it is deliberately drawn under. */
            style={{ zIndex: hoveredFuelStop === index ? MARKER_Z.hovered : MARKER_Z.fuel }}
          >
            {/* Under the waypoint pins (`MARKER_Z`), so a station that happens
                to sit on top of a stop never hides the stop. */}
            <span
              className={cn(
                "relative flex size-7 items-center justify-center transition-opacity",
                /* While a re-plan is previewed the live stops step back, so
                   the eye lands on where the driver would fuel instead. */
                previewingProposal && !proposed && hoveredFuelStop !== index && "opacity-40",
              )}
              onMouseEnter={() => setHoveredFuelStop(index)}
              onMouseLeave={() => setHoveredFuelStop((open) => (open === index ? null : open))}
            >
              <button
                type="button"
                aria-label={`${proposed ? "Proposed fuel stop" : "Fuel stop"}: ${stop.name}, ${stop.address}`}
                aria-expanded={hoveredFuelStop === index}
                onFocus={() => setHoveredFuelStop(index)}
                onBlur={() => setHoveredFuelStop((open) => (open === index ? null : open))}
                className={cn(
                  "flex size-7 cursor-default items-center justify-center rounded-full shadow-md",
                  /* Outlined and dashed = not live yet, the same "dashed is
                     not the dispatched thing" reading the trail uses. */
                  proposed
                    ? "border-2 border-dashed border-accent-orange bg-surface text-accent-orange"
                    : "bg-accent-orange text-white ring-2 ring-white",
                )}
              >
                <IconFuel className="h-3.5 w-3.5" />
              </button>
              {hoveredFuelStop === index ? <FuelStopCard stop={stop} proposed={proposed} /> : null}
            </span>
          </Marker>
        ))}

        {deadheadStart ? (
          <Marker
            longitude={deadheadStart[0]}
            latitude={deadheadStart[1]}
            anchor="center"
            style={{ zIndex: MARKER_Z.deadheadStart }}
          >
            <DeadheadStartMarker />
          </Marker>
        ) : null}

        {points.map(({ waypoint, lat, lng, index }) => {
          const isSelected = waypoint.uuid === selectedWaypoint?.uuid;
          return (
            <Marker
              key={waypoint.uuid}
              longitude={lng}
              latitude={lat}
              anchor="center"
              style={{ zIndex: MARKER_Z.stop }}
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                onSelectWaypoint?.(waypoint.uuid);
              }}
            >
              <button
                type="button"
                aria-label={`${waypoint.type === "pickup" ? "Pickup" : "Dropoff"} ${index + 1}`}
                className={cn(
                  "relative flex h-11 w-11 items-center justify-center",
                  /* Pickup orange, dropoff blue (Figma 689:9856) — the pin
                     answers "which stop is this" in the same colour the card
                     under the map uses for its Pickup/Dropoff label. Fuel pins
                     are orange too, but they carry a pump glyph and never a
                     number, so the two never read as the same thing. */
                  waypoint.type === "dropoff" ? "text-accent-blue" : "text-accent-orange",
                )}
              >
                {/* Halo + slow pulse waves only on the active pin. */}
                {isSelected ? (
                  <>
                    <span className="absolute inset-0 rounded-full bg-current opacity-20" />
                    <span
                      className="absolute inset-0 rounded-full bg-current opacity-25 animate-ping"
                      style={{ animationDuration: "3s" }}
                    />
                    <span
                      className="absolute inset-0 rounded-full bg-current opacity-20 animate-ping"
                      style={{ animationDuration: "3s", animationDelay: "1.5s" }}
                    />
                  </>
                ) : null}
                {/* Solid pin core with the number. */}
                <span
                  className={cn(
                    "relative flex h-7 w-7 items-center justify-center rounded-full bg-current shadow-md transition",
                    isSelected && "scale-110",
                  )}
                >
                  <span className="text-[14px] font-bold leading-none text-white">{index + 1}</span>
                </span>
              </button>
            </Marker>
          );
        })}

        {driver ? (
          <Marker
            longitude={driver.lng}
            latitude={driver.lat}
            anchor="center"
            style={{ zIndex: MARKER_Z.driver }}
          >
            {/* The top tier (`MARKER_Z`), over the stop pins. A truck parked
                at a stop is exactly when a dispatcher goes looking for it, and
                that is the one moment a numbered pin would swallow it — the
                numbers are in the stop cards underneath either way.

                The same marker the truck and trailer detail pages use, so "the
                truck is here" is one shape across the app. It keeps two things
                those pages have no need for: the arrow turns to the heading
                when the feed gave one, and a reading too old to call current is
                drawn muted and still. */}
            <span
              title={`${driver.label} — ${driver.detail}`}
              aria-label={`${driver.label}. ${driver.detail}`}
              className="block"
            >
              <MapVehicleMarker heading={driver.heading} stale={driver.stale} />
            </span>
          </Marker>
        ) : null}
      </Map>
      {/* Subtle overlay matches the Figma frame's rgba(0,0,0,0.05) tint. */}
      <div className="pointer-events-none absolute inset-0 bg-black/5" />
      {compact ? null : overlay}
      {compact ? null : topControls}
      {trailTooltip}
      {compact ? null : providerBadge}
    </div>
  );
}
