"use client";

import { useMemo, useState, type ReactNode } from "react";

import type { TelematicsRead, UtilizationRead } from "@/shared/api/generated/models";
import { useTruckTelematics, useTruckUtilization, useUrlParam } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { PillTabs, type PillTabItem } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowLeft, IconFuel } from "@/shared/ui/icons";

import {
  useFuelNetworksQuery,
  useLoadDetailQuery,
  useRoutePreviewQuery,
  useRouteProvidersQuery,
  useRouteSaveMutation,
} from "../../hooks";
import {
  DEFAULT_ROUTE_FUEL_INPUTS,
  hasNoFuelStops,
  toFuelRequestFields,
  type RouteFuelInputs,
} from "../../lib/route-fuel-inputs";
import { tripsOfLoad, waypointsForTrip } from "../../lib/trip-waypoints";
import { telematicsPosition } from "../../model/driver-position";
import { isLoadFinished, isTripFinished } from "../../model/status-config";
import type { Load, LoadTrip } from "../../model/types";
import { toDriverPin } from "../load-details/driver-pin";
import { dash, formatPositionAge } from "../load-details/formatters";
import { toRouteLine } from "../load-details/route-line";
import type { DriverPin, FuelStopPin, RoutePreviewLine } from "../load-details/trip-map-section";
import { RoutingCalculator } from "./routing-calculator";
import { RoutingFilterPanel } from "./routing-filter-panel";
import { RoutingFuelPlan } from "./routing-fuel-plan";
import { RoutingRouteCard } from "./routing-route-card";
import { RoutingStopCards } from "./routing-stop-cards";

/** `?trip=` — which of the load's trips is being routed. */
const TRIP_PARAM = "trip";

/** The 54px page header (Figma 1023:55973) — back + title, actions on the right. */
function RoutingHeader({
  onBack,
  backDisabled,
  children,
}: {
  onBack: () => void;
  backDisabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="flex h-13.5 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4">
      <button
        type="button"
        onClick={onBack}
        disabled={backDisabled}
        className="flex items-center gap-2 text-label hover:text-label-secondary disabled:opacity-50"
      >
        <IconArrowNarrowLeft className="size-6" />
        <span className="text-xl leading-8 font-medium">Routing</span>
      </button>
      {children ? <div className="flex min-w-0 items-center gap-2">{children}</div> : null}
    </header>
  );
}

function PageFrame({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface">{children}</div>;
}

function RoutingSkeleton({ onBack }: { onBack: () => void }) {
  return (
    <PageFrame>
      <RoutingHeader onBack={onBack} />
      <div className="flex min-h-0 flex-1 gap-1 bg-surface-secondary pt-1">
        <div className="flex flex-1 flex-col gap-3 bg-surface p-3">
          <Skeleton className="h-10 w-64 rounded-[14px]" />
          <div className="flex gap-3">
            <Skeleton className="h-87.5 flex-1 rounded-2xl" />
            <Skeleton className="h-87.5 flex-1 rounded-2xl" />
          </div>
        </div>
        <div className="flex w-100 flex-col gap-2 bg-surface p-2.5">
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-12.5 w-full rounded-xl" />
          <Skeleton className="h-12.5 w-full rounded-xl" />
        </div>
      </div>
    </PageFrame>
  );
}

/** The backend's MPG when no figure is sent (`fuel_mpg_override`). */
const DEFAULT_MPG = 6.5;

const roundTo = (value: number, digits: number) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const formatPeriodDay = (value: string) =>
  new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export interface LoadRoutingPageProps {
  loadId: string;
  /** Back to the load — also where a successful save lands. */
  onBack: () => void;
}

/**
 * The load's Routing page (Figma 1023:55759, `docs/tasks/load-routing.md`):
 * pick a mileage provider, compare Route 1..N, optionally price a fuel plan
 * for every option, and save one to the trip. All money is the backend's
 * (`POST /trips/{uuid}/route-preview`); the page only lays it out and draws
 * the map.
 */
export function LoadRoutingPage({ loadId, onBack }: LoadRoutingPageProps) {
  const query = useLoadDetailQuery(loadId);

  if (query.isLoading) return <RoutingSkeleton onBack={onBack} />;

  if (!query.data) {
    return (
      <PageFrame>
        <RoutingHeader onBack={onBack} />
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8">
          <p className="text-sm text-label-secondary">Failed to load this load.</p>
          <Button variant="outline" size="sm" onClick={onBack}>
            Back to the load
          </Button>
        </div>
      </PageFrame>
    );
  }

  return <RoutingForLoad load={query.data} onBack={onBack} />;
}

function RoutingForLoad({ load, onBack }: { load: Load; onBack: () => void }) {
  const trips = useMemo(
    () => tripsOfLoad({ trip: load.trip, trips: load.trips }),
    [load.trip, load.trips],
  );
  /* Native history: only this page reads `?trip=`, so a router replace would
     fetch the route's RSC payload on every switch for nothing. */
  const [tripParam, setTripParam] = useUrlParam(TRIP_PARAM, { method: "replace", native: true });
  const trip =
    trips.find((t) => t.uuid === tripParam) ??
    trips.find((t) => t.uuid === load.trip?.uuid) ??
    trips[0] ??
    null;

  /* The trip's truck: its ELD snapshot puts it on the map and gives the tank
     level, its provider fuel report gives the MPG. A finished trip's truck is
     on another job now, so neither its position nor its tank is this trip's;
     its MPG still is. */
  const isFinished =
    isLoadFinished(load.effective_status || load.status) || isTripFinished(trip?.trip_status);
  const truckUuid = trip?.truck?.uuid ?? null;
  const telematicsQuery = useTruckTelematics(isFinished ? null : truckUuid);
  const utilizationQuery = useTruckUtilization(truckUuid);

  if (!trip) {
    return (
      <PageFrame>
        <RoutingHeader onBack={onBack} />
        <div className="flex flex-1 items-center justify-center p-8">
          <p className="text-sm text-label-secondary">
            This load has no trip yet — assign a driver first, then route it.
          </p>
        </div>
      </PageFrame>
    );
  }

  /* Held until the truck's figures are in: they seed the Fuel plan inputs,
     which key the preview, so previewing first would price every option
     twice. An error or a truck-less trip releases it (`isLoading` is false). */
  if (telematicsQuery.isLoading || utilizationQuery.isLoading) {
    return <RoutingSkeleton onBack={onBack} />;
  }

  /* Keyed by trip: another trip is another set of stops, another saved route
     and another truck's tank, so every input starts over rather than carrying
     one trip's choices onto the next. */
  return (
    <RoutingForTrip
      key={trip.uuid}
      load={load}
      trips={trips}
      trip={trip}
      telematics={telematicsQuery.data ?? null}
      utilization={utilizationQuery.data ?? null}
      onTripChange={setTripParam}
      onBack={onBack}
    />
  );
}

function RoutingForTrip({
  load,
  trips,
  trip,
  telematics,
  utilization,
  onTripChange,
  onBack,
}: {
  load: Load;
  trips: LoadTrip[];
  trip: LoadTrip;
  telematics: TelematicsRead | null;
  /** The truck's latest provider fuel report that states an MPG. */
  utilization: UtilizationRead | null;
  onTripChange: (tripUuid: string) => void;
  onBack: () => void;
}) {
  const [provider, setProvider] = useState<string | null>(null);
  /* Ask the provider for a toll-free route. Not the Tolls figure in the
     Calculator, which prices whatever route came back — this changes which
     roads are offered at all, so every option is re-fetched. */
  const [avoidTolls, setAvoidTolls] = useState(false);
  /* The truck's own figures pre-fill the Fuel plan boxes and the plan is
     priced with them until somebody types over them. Seeded once, at mount —
     the parent waits for both requests, so nothing re-keys the preview later. */
  const truckMpg =
    utilization?.efficiency_mpg != null ? roundTo(utilization.efficiency_mpg, 1) : null;
  const eldFuelPct =
    telematics?.fuel_percentage != null ? roundTo(telematics.fuel_percentage, 1) : null;
  const [fuel, setFuel] = useState<RouteFuelInputs>(() => ({
    ...DEFAULT_ROUTE_FUEL_INPUTS,
    mpgOverride: truckMpg,
    currentLevel: { unit: "pct", value: eldFuelPct },
  }));
  const [routeIndex, setRouteIndex] = useState(0);
  const [selectedStopUuid, setSelectedStopUuid] = useState<string | null>(null);

  const { data: providers } = useRouteProvidersQuery();
  const {
    data: preview,
    isLoading: previewLoading,
    isFetching: previewFetching,
    isPlaceholderData: previewIsStale,
    isError: previewError,
  } = useRoutePreviewQuery({
    tripUuid: trip.uuid,
    provider,
    avoidTolls,
    fuel,
    enabled: true,
  });
  const saveMutation = useRouteSaveMutation();
  const canSave = useCan(PERMISSIONS.TRIP_UPDATE);
  const saving = saveMutation.isPending;

  const waypoints = useMemo(
    () =>
      waypointsForTrip(
        [...load.waypoints].sort((a, b) => a.order - b.order),
        trip.uuid,
        load.trip?.uuid,
      ),
    [load.waypoints, load.trip?.uuid, trip.uuid],
  );
  /* Figma opens with the first stop lit; a click on a card or a pin moves it. */
  const selectedWaypoint =
    waypoints.find((w) => w.uuid === selectedStopUuid) ?? waypoints[0] ?? null;

  const routes = useMemo(() => preview?.routes ?? [], [preview?.routes]);
  const activeIndex = Math.min(routeIndex, Math.max(0, routes.length - 1));
  const route = routes[activeIndex] ?? null;

  /* A different set of roads (another provider, tolls avoided) is a different
     set of alternatives — Route 2 there is not Route 2 here, so the selection
     goes back to the provider's primary instead of pointing at another line. */
  const changeProvider = (next: string) => {
    setProvider(next);
    setRouteIndex(0);
  };
  const changeAvoidTolls = (next: boolean) => {
    setAvoidTolls(next);
    setRouteIndex(0);
  };
  const changeFuel = (patch: Partial<RouteFuelInputs>) =>
    setFuel((current) => ({ ...current, ...patch }));

  /* Where each pre-filled figure came from — an MPG nobody can trace back
     reads as a guess, and the plan is only as right as it is. */
  const mpgHint =
    truckMpg == null
      ? `No fuel report for this truck · blank uses ${DEFAULT_MPG}`
      : fuel.mpgOverride === truckMpg && utilization
        ? `Truck average, ${formatPeriodDay(utilization.period_start)}–${formatPeriodDay(
            utilization.period_end,
          )}`
        : `Truck averages ${truckMpg} mpg`;
  const fuelAge = formatPositionAge(telematics?.located_at ?? null, Date.now());
  const levelHint =
    fuel.currentLevel.unit !== "pct" || eldFuelPct == null
      ? null
      : fuel.currentLevel.value === eldFuelPct
        ? ["ELD reading", fuelAge].filter(Boolean).join(" · ")
        : `ELD reads ${eldFuelPct}%`;

  /* The truck on the map, from the same snapshot — the marker the load page
     draws, at the point the deadhead is measured from. */
  const truckPin = useMemo<DriverPin | null>(() => {
    const position = telematicsPosition(telematics);
    return position ? toDriverPin(position, trip) : null;
  }, [telematics, trip]);

  // Every alternative drawn at once: the active tab on top, the rest under it.
  const routeLines = useMemo<RoutePreviewLine[]>(() => {
    const lines: RoutePreviewLine[] = [];
    routes.forEach((r, index) => {
      const geometry = toRouteLine(r.geometry);
      if (geometry) lines.push({ geometry, selected: index === activeIndex });
    });
    return lines;
  }, [routes, activeIndex]);

  // The user's pick, else what the backend resolved (saved provider / company default).
  const selectedProvider = provider ?? preview?.provider ?? "";
  const fuelPlan = (fuel.includeFuelPlan ? route?.fuel_plan : null) ?? null;
  /* Fuel stops are per company and start empty: with none imported the plan
     can place no stop, and the card says so instead of "no stop needed". The
     same cached query the Fuel networks field reads (gated on fuel_stop:read). */
  const { data: fuelNetworks } = useFuelNetworksQuery(fuel.includeFuelPlan);
  const noFuelStops = hasNoFuelStops(fuelNetworks);

  // Only the option on screen gets pins — each alternative has its own plan.
  const fuelStopPins = useMemo<FuelStopPin[]>(
    () =>
      (fuelPlan?.decisions ?? []).map((decision) => ({
        lat: decision.stop.lat,
        lng: decision.stop.lng,
        name: decision.stop.station_name,
        action: decision.action,
        address: [decision.stop.city, decision.stop.state].filter(Boolean).join(", ") || "—",
        routeMiles: decision.stop.route_miles,
        gallons: decision.gallons_to_buy,
        cost: decision.cost,
        /* The preview quotes the pump price outright — `cpg` is what the
           station charges, while cost/gallons is what this stop averages. */
        pricePerGallon: decision.stop.cpg,
      })),
    [fuelPlan],
  );

  /* Which tab the backend priced cheapest once fuel is counted. A hint, never
     a selection: cheapest-on-fuel is not automatically the route to save. Gated
     on the switch: right after it goes off, the kept previous answer still
     carries the fuel-on index until the fuel-off one arrives. */
  const fuelOptimizedIndex = fuel.includeFuelPlan ? (preview?.fuel_optimized_index ?? null) : null;
  const routeTabs = useMemo<PillTabItem<string>[]>(
    () =>
      routes.map((r, index) => ({
        value: String(index),
        label: r.is_saved ? `Route ${index + 1} · Saved` : `Route ${index + 1}`,
        icon:
          index === fuelOptimizedIndex ? (
            <IconFuel
              aria-label="Cheapest fuel of these options"
              className="size-4 text-accent-orange"
            />
          ) : undefined,
      })),
    [routes, fuelOptimizedIndex],
  );

  /* While a re-price is in flight the tabs still show the previous answer
     (kept on purpose, so the page does not blank) — saving then would store
     the old option's miles under the new provider or fuel inputs. */
  const canSubmit = Boolean(route) && !previewIsStale && !saving;

  const handleSave = () => {
    if (!route || previewIsStale) return;
    saveMutation.mutate(
      {
        tripUuid: trip.uuid,
        body: {
          provider: selectedProvider,
          // Saved with the route: the backend recomputes deadhead under the
          // same rule the miles above were measured with.
          avoid_tolls: avoidTolls,
          loaded_miles: route.loaded_miles,
          duration_minutes: route.duration_minutes,
          // Saving with the plan on IS the approval of it — the backend
          // re-prices it against the row it just persisted and versions it,
          // so the driver gets these stations, not the preview's.
          ...toFuelRequestFields(fuel),
        },
      },
      { onSuccess: onBack },
    );
  };

  return (
    <PageFrame>
      <RoutingHeader onBack={onBack} backDisabled={saving}>
        {canSave ? (
          <>
            <button
              type="button"
              onClick={onBack}
              disabled={saving}
              className="flex h-9 w-25 items-center justify-center rounded-xl border border-line bg-surface px-3 text-sm leading-5 font-medium text-label hover:bg-surface-secondary disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!canSubmit}
              className="flex h-9 w-25 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-sm leading-5 font-medium text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? <Spinner className="size-4" /> : null}
              Save
            </button>
          </>
        ) : null}
      </RoutingHeader>

      {/* Blocks are split by 4px `bg-surface-secondary` gutters, as on the
          load page; 1px `border-line` rules only inside a block. */}
      <div className="flex min-h-0 flex-1 gap-1 bg-surface-secondary pt-1">
        <div className="@container flex min-w-0 flex-1 flex-col gap-1 overflow-y-auto">
          <section
            className={
              fuel.includeFuelPlan
                ? "flex shrink-0 flex-col gap-3 bg-surface p-3"
                : "flex flex-1 flex-col gap-3 bg-surface p-3"
            }
          >
            {routeTabs.length > 0 ? (
              <PillTabs
                items={routeTabs}
                value={String(activeIndex)}
                onChange={(value) => setRouteIndex(Number(value))}
                ariaLabel="Route options"
                className="self-start"
                itemClassName="min-w-18"
              />
            ) : previewLoading ? (
              <Skeleton className="h-10 w-64 rounded-[14px]" />
            ) : null}
            {previewError ? (
              <p className="text-sm text-label-tertiary">
                Couldn&apos;t load route options. Try another provider.
              </p>
            ) : null}

            {/* Side by side as in Figma (a 1256px column); on a narrower
                screen the map and the Calculator stack instead of squeezing
                the readouts and stop cards. */}
            <div className="flex flex-col gap-3 @min-[1000px]:flex-row">
              <RoutingRouteCard
                preview={preview}
                route={route}
                fetching={previewFetching}
                waypoints={waypoints}
                selectedWaypoint={selectedWaypoint}
                onSelectWaypoint={setSelectedStopUuid}
                routeLines={routeLines}
                fuelStops={fuelStopPins}
                truck={truckPin}
                provider={selectedProvider}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <RoutingCalculator
                  totalRevenue={preview?.total_revenue}
                  route={route}
                  fuelPlan={fuelPlan}
                  includeFuelPlan={fuel.includeFuelPlan}
                  avoidTolls={avoidTolls}
                  provider={selectedProvider}
                  stale={previewIsStale}
                />
                <RoutingStopCards
                  waypoints={waypoints}
                  selectedUuid={selectedWaypoint?.uuid ?? null}
                  onSelect={setSelectedStopUuid}
                />
              </div>
            </div>
          </section>

          {fuel.includeFuelPlan ? (
            <section className="flex-1 bg-surface p-3">
              <RoutingFuelPlan
                plan={fuelPlan}
                loading={previewFetching}
                failed={previewError}
                eldPositionAt={telematics?.located_at ?? null}
                noFuelStops={noFuelStops}
                fuelStopsHref={"/fuel"}
                copyTitle={`Fuel plan — ${dash(trip.internal_id ?? load.load_number)}, Route ${
                  activeIndex + 1
                }`}
              />
            </section>
          ) : null}
        </div>

        <RoutingFilterPanel
          trips={trips}
          tripUuid={trip.uuid}
          onTripChange={onTripChange}
          providers={providers ?? preview?.providers ?? []}
          provider={selectedProvider}
          onProviderChange={changeProvider}
          avoidTolls={avoidTolls}
          onAvoidTollsChange={changeAvoidTolls}
          fuel={fuel}
          onFuelChange={changeFuel}
          mpgHint={mpgHint}
          levelHint={levelHint}
          disabled={saving}
        />
      </div>
    </PageFrame>
  );
}
