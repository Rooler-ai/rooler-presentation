"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  APIProvider,
  Map,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import { env } from "@/shared/config/env";
import { reportGoogleDirectionsFailure } from "@/shared/lib/maps-monitoring";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { EntitySelect, PlacesAutocomplete } from "@/shared/ui";
import {
  Fuel,
  Navigation,
  RotateCcw,
  Route,
  GripVertical,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTheme } from "next-themes";
import { usePlanFuelRouteMutation } from "../hooks/use-fuel-route-mutation";
import type {
  FuelRouteAllStop,
  FuelRouteDecision,
  FuelRouteRequest,
  FuelRouteResponse,
} from "../model/fuel";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface WaypointItem {
  id: string;
  place: PlaceResult | null;
}

interface PlaceResult {
  lat: number;
  lng: number;
  label: string;
}

export interface FuelRouteMapProps {
  routeResponse: FuelRouteResponse | null;
  selectedStopIds: string[];
  onRoutePlanned: (response: FuelRouteResponse, selectedIds: string[]) => void;
  onRouteClear: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getWaypointLabel(index: number, total: number): string {
  if (index === 0) return "Origin";
  if (index === total - 1) return "Destination";
  return `Stop ${index}`;
}

// ---------------------------------------------------------------------------
// Sortable waypoint row
// ---------------------------------------------------------------------------

function SortableWaypointRow({
  item,
  label,
  canRemove,
  onSelect,
  onClear,
  onRemove,
}: {
  item: WaypointItem;
  label: string;
  canRemove: boolean;
  onSelect: (place: PlaceResult) => void;
  onClear: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 999 : undefined,
    position: "relative",
  };

  return (
    <div ref={setNodeRef} style={style} className="flex items-end gap-1.5">
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="mb-1.5 cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground flex-shrink-0 touch-none"
        tabIndex={-1}
        aria-label="Drag to reorder"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <div className="flex flex-col gap-1 flex-1 min-w-0">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <PlacesAutocomplete
          placeholder={label}
          value={item.place?.label ?? ""}
          onSelect={onSelect}
          onClear={onClear}
        />
      </div>
      <button
        type="button"
        onClick={onRemove}
        disabled={!canRemove}
        className="mb-1.5 flex-shrink-0 text-muted-foreground hover:text-destructive disabled:opacity-0 disabled:pointer-events-none"
        tabIndex={-1}
        aria-label="Remove stop"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Route polyline
// ---------------------------------------------------------------------------

function RoutePolyline({
  origin,
  destination,
  waypoints,
}: {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  waypoints?: google.maps.LatLngLiteral[];
}) {
  const map = useMap();
  const routesLibrary = useMapsLibrary("routes");
  const [directionsService, setDirectionsService] = useState<google.maps.DirectionsService | null>(
    null,
  );
  const polylineRef = useRef<google.maps.Polyline | null>(null);

  const originLat = origin.lat;
  const originLng = origin.lng;
  const destLat = destination.lat;
  const destLng = destination.lng;
  const waypointsKey = waypoints?.map((w) => `${w.lat},${w.lng}`).join("|") ?? "";

  useEffect(() => {
    if (!routesLibrary) return;
    setDirectionsService(new routesLibrary.DirectionsService());
  }, [routesLibrary]);

  useEffect(() => {
    if (!directionsService || !map) return;

    polylineRef.current?.setMap(null);
    polylineRef.current = null;

    let cancelled = false;

    const directionsWaypoints: google.maps.DirectionsWaypoint[] = (waypoints ?? []).map((w) => ({
      location: w,
      stopover: false,
    }));

    directionsService
      .route({
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        waypoints: directionsWaypoints,
        optimizeWaypoints: false,
        travelMode: google.maps.TravelMode.DRIVING,
      })
      .then((result) => {
        if (cancelled) return;
        const path: google.maps.LatLng[] = [];
        result.routes[0]?.legs?.forEach((leg) => {
          leg.steps?.forEach((step) => {
            step.path?.forEach((pt) => path.push(pt));
          });
        });
        if (!path.length) return;
        polylineRef.current = new google.maps.Polyline({
          path,
          geodesic: true,
          strokeColor: "#10B981",
          strokeOpacity: 0.85,
          strokeWeight: 5,
          map,
        });
      })
      .catch((error: unknown) => {
        // The stops still render without the polyline; an unroutable pair is a
        // breadcrumb, a key/quota refusal an event (F064).
        reportGoogleDirectionsFailure("fuel-route-map", error);
      });

    return () => {
      cancelled = true;
      polylineRef.current?.setMap(null);
      polylineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directionsService, map, originLat, originLng, destLat, destLng, waypointsKey]);

  return null;
}

// ---------------------------------------------------------------------------
// Bounds fitter
// ---------------------------------------------------------------------------

function BoundsFitter({ stops }: { stops: FuelRouteAllStop[] }) {
  const map = useMap();

  useEffect(() => {
    if (!map || stops.length === 0) return;
    const bounds = new google.maps.LatLngBounds();
    stops.forEach((s) => bounds.extend({ lat: s.lat, lng: s.lng }));
    map.fitBounds(bounds, 60);
  }, [map, stops]);

  return null;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function FuelRouteMap({
  routeResponse,
  selectedStopIds,
  onRoutePlanned,
  onRouteClear,
}: FuelRouteMapProps) {
  const {
    mutate: planRoute,
    isPending: isPlanning,
    error: mutationError,
    reset: resetMutation,
  } = usePlanFuelRouteMutation();

  const routeError = mutationError instanceof Error ? mutationError.message : null;

  const { resolvedTheme } = useTheme();
  const mapColorScheme = resolvedTheme === "dark" ? "DARK" : "LIGHT";

  const [selectedStop, setSelectedStop] = useState<FuelRouteAllStop | null>(null);

  // Driver search state
  // Form state — waypoints
  const [waypoints, setWaypoints] = useState<WaypointItem[]>([
    { id: "wp-origin", place: null },
    { id: "wp-dest", place: null },
  ]);
  const [driverUuid, setDriverUuid] = useState<string | null>(null);
  const [tankCapacity, setTankCapacity] = useState("");
  const [mpg, setMpg] = useState("");
  const [currentFuelPct, setCurrentFuelPct] = useState("");
  const [bufferPct, setBufferPct] = useState("");
  const [radiusMiles, setRadiusMiles] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function handleWaypointDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setWaypoints((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  }

  function addWaypoint() {
    setWaypoints((prev) => {
      const next = [...prev];
      next.splice(next.length - 1, 0, {
        id: `wp-${Date.now()}`,
        place: null,
      });
      return next;
    });
  }

  function removeWaypoint(id: string) {
    setWaypoints((prev) => prev.filter((item) => item.id !== id));
  }

  function updateWaypoint(id: string, place: PlaceResult | null) {
    setWaypoints((prev) => prev.map((item) => (item.id === id ? { ...item, place } : item)));
  }

  const apiKey = env.googleMapsApiKey ?? "";

  const allStops = routeResponse?.all_stops ?? [];
  const decisions = routeResponse?.decisions ?? [];
  const selectedSet = new Set(selectedStopIds);

  const getDecision = (stop: FuelRouteAllStop): FuelRouteDecision | undefined =>
    decisions.find((d) => d.stop.station_name === stop.station_name && d.stop.city === stop.city);

  const hasRoute = allStops.length > 0;

  const defaultCenter = hasRoute
    ? {
        lat: allStops.reduce((s, p) => s + p.lat, 0) / allStops.length,
        lng: allStops.reduce((s, p) => s + p.lng, 0) / allStops.length,
      }
    : { lat: 39.5, lng: -98.35 };

  function handlePlan() {
    resetMutation();
    const req: FuelRouteRequest = {};
    if (driverUuid) req.driver_uuid = driverUuid;
    const filledWaypoints = waypoints
      .map((w) => w.place)
      .filter((p): p is PlaceResult => p !== null)
      .map((p) => ({ lat: p.lat, lng: p.lng }));
    if (filledWaypoints.length >= 2) req.waypoints = filledWaypoints;
    if (tankCapacity) req.tank_capacity = parseFloat(tankCapacity);
    if (mpg) req.mpg = parseFloat(mpg);
    if (currentFuelPct) req.current_fuel_pct = parseFloat(currentFuelPct);
    if (bufferPct) req.buffer_pct = parseFloat(bufferPct);
    if (radiusMiles) req.radius_miles = parseFloat(radiusMiles);

    planRoute(req, {
      onSuccess: (response) => {
        const ids = response.all_stops.filter((s) => s.selected).map((s) => s.fuel_stop_id);
        onRoutePlanned(response, ids);
      },
    });
  }

  if (!apiKey) return null;

  return (
    <APIProvider apiKey={apiKey}>
      <div className="border border-border rounded-md p-4 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Route className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">
              {hasRoute
                ? `Fuel Route — ${selectedStopIds.length} stop${
                    selectedStopIds.length !== 1 ? "s" : ""
                  } selected`
                : "Plan Fuel Route"}
            </span>
            {isPlanning && (
              <Badge variant="secondary" className="text-xs">
                Planning…
              </Badge>
            )}
            {hasRoute && (
              <>
                <Badge variant="outline" className="text-xs tabular-nums">
                  {allStops.length} stops evaluated
                </Badge>
                <Badge variant="outline" className="text-xs tabular-nums text-emerald-600">
                  ${routeResponse!.total_cost.toFixed(2)} total
                </Badge>
                <Badge variant="outline" className="text-xs tabular-nums">
                  {routeResponse!.total_gallons.toFixed(1)} gal
                </Badge>
                <Badge
                  variant="outline"
                  className="text-xs tabular-nums text-amber-600 dark:text-amber-400"
                >
                  avg {routeResponse!.avg_cpg.toFixed(3)} ¢/gal
                </Badge>
                {routeResponse!.warnings.length > 0 && (
                  <TooltipProvider delayDuration={0}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Badge
                          variant="outline"
                          className="text-xs text-yellow-600 dark:text-yellow-400 cursor-default"
                        >
                          {routeResponse!.warnings.length} warning
                          {routeResponse!.warnings.length !== 1 ? "s" : ""}
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent className="dark px-2 py-1.5 max-w-xs" showArrow={true}>
                        <ul className="space-y-1">
                          {routeResponse!.warnings.map((w, i) => (
                            <li key={i} className="text-xs leading-snug">
                              {w}
                            </li>
                          ))}
                        </ul>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </>
            )}
          </div>
          {hasRoute && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onRouteClear}
              className="h-7 px-2 text-xs text-muted-foreground"
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              Clear
            </Button>
          )}
        </div>

        {/* Route planning form */}
        <div className="flex flex-col gap-3">
          {/* Controls row */}
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <EntitySelect
                entityType="driver"
                value={driverUuid}
                onChange={setDriverUuid}
                placeholder="Select driver (optional)"
                allowNone
              />
            </div>

            {/* Truck params popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 px-2.5 shrink-0 gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="text-xs hidden sm:inline">Settings</span>
                  {(tankCapacity || mpg || currentFuelPct || bufferPct || radiusMiles) && (
                    <span className="inline-flex items-center justify-center w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 p-3">
                <p className="text-xs font-medium mb-2.5 text-foreground">
                  Truck &amp; Route Settings
                </p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">Tank (gal)</Label>
                    <Input
                      type="number"
                      placeholder="300"
                      value={tankCapacity}
                      onChange={(e) => setTankCapacity(e.target.value)}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">MPG</Label>
                    <Input
                      type="number"
                      placeholder="6.5"
                      value={mpg}
                      onChange={(e) => setMpg(e.target.value)}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">Current Fuel %</Label>
                    <Input
                      type="number"
                      placeholder="50"
                      min={0}
                      max={100}
                      value={currentFuelPct}
                      onChange={(e) => setCurrentFuelPct(e.target.value)}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">Buffer %</Label>
                    <Input
                      type="number"
                      placeholder="10"
                      min={0}
                      max={100}
                      value={bufferPct}
                      onChange={(e) => setBufferPct(e.target.value)}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div className="col-span-2 flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">Search Radius (mi)</Label>
                    <Input
                      type="number"
                      placeholder="10"
                      value={radiusMiles}
                      onChange={(e) => setRadiusMiles(e.target.value)}
                      className="h-7 text-xs"
                    />
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <Button
              onClick={handlePlan}
              disabled={isPlanning}
              size="sm"
              className="h-9 text-sm shrink-0"
            >
              <Navigation className="h-3.5 w-3.5 mr-1.5" />
              {isPlanning ? "Planning…" : "Plan Route"}
            </Button>
          </div>

          {/* Waypoints */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Stops</Label>
              <button
                type="button"
                onClick={addWaypoint}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <Plus className="h-3 w-3" />
                Add stop
              </button>
            </div>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleWaypointDragEnd}
            >
              <SortableContext
                items={waypoints.map((w) => w.id)}
                strategy={verticalListSortingStrategy}
              >
                {waypoints.map((wp, index) => (
                  <SortableWaypointRow
                    key={wp.id}
                    item={wp}
                    label={getWaypointLabel(index, waypoints.length)}
                    canRemove={waypoints.length > 2}
                    onSelect={(place) => updateWaypoint(wp.id, place)}
                    onClear={() => updateWaypoint(wp.id, null)}
                    onRemove={() => removeWaypoint(wp.id)}
                  />
                ))}
              </SortableContext>
            </DndContext>
          </div>
        </div>

        {routeError && <p className="text-xs text-destructive">{routeError}</p>}

        {/* Map */}
        {hasRoute && (
          <div className="rounded-md overflow-hidden border border-border h-[480px]">
            <Map
              style={{ width: "100%", height: "100%" }}
              defaultCenter={defaultCenter}
              defaultZoom={5}
              gestureHandling="greedy"
              disableDefaultUI={false}
              mapId="fuel-route-map"
              colorScheme={mapColorScheme}
              onClick={() => setSelectedStop(null)}
            >
              <BoundsFitter stops={allStops} />

              {selectedStopIds.length >= 2 &&
                (() => {
                  const ordered = allStops
                    .filter((s) => selectedSet.has(s.fuel_stop_id))
                    .sort((a, b) => a.route_fraction - b.route_fraction);
                  if (ordered.length < 2) return null;
                  const firstOrdered = ordered[0]!;
                  const lastOrdered = ordered[ordered.length - 1]!;
                  const origin = { lat: firstOrdered.lat, lng: firstOrdered.lng };
                  const destination = {
                    lat: lastOrdered.lat,
                    lng: lastOrdered.lng,
                  };
                  const intermediates = ordered.map((s) => ({
                    lat: s.lat,
                    lng: s.lng,
                  }));
                  return (
                    <RoutePolyline
                      origin={origin}
                      destination={destination}
                      waypoints={intermediates}
                    />
                  );
                })()}

              {allStops.map((stop) => {
                const isSelected = selectedSet.has(stop.fuel_stop_id);
                return (
                  <AdvancedMarker
                    key={stop.fuel_stop_id}
                    position={{ lat: stop.lat, lng: stop.lng }}
                    title={stop.station_name}
                    zIndex={isSelected ? 10 : 1}
                    onClick={() => setSelectedStop(stop)}
                  >
                    <div
                      className={`
                        relative flex items-center justify-center rounded-full border-2 shadow-md
                        transition-transform hover:scale-110 cursor-pointer
                        ${
                          isSelected
                            ? "bg-emerald-500 border-white w-8 h-8"
                            : "bg-white dark:bg-zinc-200 border-zinc-300 dark:border-zinc-400 w-6 h-6 opacity-85"
                        }
                      `}
                    >
                      <Fuel
                        className={isSelected ? "h-4 w-4 text-white" : "h-3 w-3 text-zinc-500"}
                      />
                      {isSelected && (
                        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-30 animate-ping" />
                      )}
                    </div>
                  </AdvancedMarker>
                );
              })}

              {selectedStop && (
                <InfoWindow
                  position={{ lat: selectedStop.lat, lng: selectedStop.lng }}
                  onCloseClick={() => setSelectedStop(null)}
                  pixelOffset={[0, -22]}
                >
                  <div className="px-2 pb-2 pt-0 min-w-[200px] max-w-[280px]">
                    <div className="flex items-center gap-1.5 mb-1">
                      {selectedSet.has(selectedStop.fuel_stop_id) && (
                        <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      )}
                      <h3 className="font-bold text-sm text-foreground leading-tight">
                        {selectedStop.station_name}
                      </h3>
                    </div>
                    <p className="text-xs text-muted-foreground mb-1">
                      {selectedStop.city}, {selectedStop.state}
                    </p>
                    <div className="text-xs text-foreground/80 space-y-0.5">
                      <p>
                        <span className="font-medium">Price:</span> ${selectedStop.cpg.toFixed(3)}
                        /gal
                      </p>
                      <p>
                        <span className="font-medium">Route miles:</span>{" "}
                        {selectedStop.route_miles.toFixed(1)} mi
                      </p>
                      {selectedStop.detour_miles > 0 && (
                        <p>
                          <span className="font-medium">Detour:</span>{" "}
                          {selectedStop.detour_miles.toFixed(1)} mi
                        </p>
                      )}
                      {(() => {
                        const decision = getDecision(selectedStop);
                        if (!decision) return null;
                        return (
                          <>
                            <p>
                              <span className="font-medium">Action:</span> {decision.action}
                            </p>
                            <p>
                              <span className="font-medium">Buy:</span>{" "}
                              {decision.gallons_to_buy.toFixed(1)} gal ($
                              {decision.cost.toFixed(2)})
                            </p>
                          </>
                        );
                      })()}
                      {!selectedSet.has(selectedStop.fuel_stop_id) && (
                        <p className="text-muted-foreground/60 italic">Not selected</p>
                      )}
                    </div>
                  </div>
                </InfoWindow>
              )}
            </Map>
          </div>
        )}
      </div>
    </APIProvider>
  );
}
