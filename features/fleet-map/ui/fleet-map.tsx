"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { Layer, Marker, Source, type MapRef } from "react-map-gl/mapbox";
import type { Map as MapboxMap } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useTheme } from "next-themes";

import { env } from "@/shared/config/env";
import { useMapboxContainerResize } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { NORTH_AMERICA_BOUNDS } from "@/shared/lib/geo";
import { reportMapboxLoadError } from "@/shared/lib/maps-monitoring";
import { IconMarkerPin01 } from "@/shared/ui/icons";
import { useBasemap } from "@/shared/ui/vehicle-map-surface";

import {
  FLEET_PIN_ICON_OFFSET,
  FLEET_PIN_PIXEL_RATIO,
  drawFleetPin,
  fleetBounds,
  fleetPinImageExpression,
  parseFleetPinImageId,
} from "../lib";
import type { FleetVehicle } from "../model";
import { FLEET_PIN_LABEL_OFFSET, FleetPinLabel } from "./fleet-pin-label";
import { useFleetPins, type FleetPinTarget } from "./use-fleet-pins";

const MAPBOX_TOKEN = env.mapboxToken;

/** The lower 48 — the camera before any unit has a position. */
const DEFAULT_VIEW = { longitude: -98.5, latitude: 39.5, zoom: 3.6 };
/** The status bar covers the top 48px; framing keeps pins clear of it. */
const FIT_OPTIONS = { padding: { top: 72, right: 48, bottom: 48, left: 48 }, maxZoom: 9 };
/*
 * Opening a truck always moves the camera a little closer: one and a half
 * zoom levels in, but never farther out than its state and the ones around it
 * (Figma 5204:89503) and never closer than a town.
 */
const FOCUS_ZOOM_STEP = 1.5;
const FOCUS_MIN_ZOOM = 6;
const FOCUS_MAX_ZOOM = 12;
const CAMERA_MS = 800;
const PIN_SOURCE_ID = "fleet-vehicles";
const PIN_LAYER_ID = "fleet-vehicle-pins";
/** The source starts empty and is never handed React data — `useFleetPins` fills it. */
const NO_PINS: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

const focusZoom = (current: number) =>
  Math.min(Math.max(current + FOCUS_ZOOM_STEP, FOCUS_MIN_ZOOM), FOCUS_MAX_ZOOM);

export interface FleetMapFocus {
  longitude: number;
  latitude: number;
}

export interface FleetMapProps {
  vehicles: FleetVehicle[];
  /** The opened truck: the camera flies to it, and back to where it was once cleared. */
  focus?: FleetMapFocus | null;
  /** A pin was clicked — the topmost one where several overlap. The caller decides open vs close. */
  onSelect?: (uuid: string) => void;
  className?: string;
}

/**
 * Every truck as a pin (Figma 5204:90126). ONE GeoJSON source and ONE symbol
 * layer whatever the fleet's size: pins are images on the GPU, not DOM
 * markers, so pans stay smooth. `useFleetPins` feeds the source and slides
 * the pins that moved.
 * Overlap is allowed and placement ignored — a pin never hides or fades
 * because a neighbour moved. Hovering a pin shows its truck number over it
 * (Figma 5209:90488) — one DOM marker, for the hovered truck only.
 */
export function FleetMap({ vehicles, focus = null, onSelect, className }: FleetMapProps) {
  const mapRef = useRef<MapRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const { mapStyle } = useBasemap(mapRef);
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : "light";

  useMapboxContainerResize(mapRef, containerRef, Boolean(MAPBOX_TOKEN) && !mapFailed);

  // Framed once, on the first fleet seen — a later update never moves the
  // camera under the user. A reused map instance applies it again on mount.
  const [initialViewState] = useState(() => {
    if (focus) return { ...focus, zoom: FOCUS_MIN_ZOOM };
    const bounds = fleetBounds(vehicles);
    return bounds ? { bounds, fitBoundsOptions: FIT_OPTIONS } : DEFAULT_VIEW;
  });

  /* Opening a truck flies to it and remembers the camera; closing flies back
     there. A page that opened on a truck has no camera to go back to, so
     closing frames the fleet instead. A focus that moves (a fresher position)
     is followed without touching the zoom. */
  const returnToRef = useRef<{ center: [number, number]; zoom: number } | "fleet" | null>(
    focus ? "fleet" : null,
  );
  const vehiclesRef = useRef(vehicles);
  vehiclesRef.current = vehicles;
  const isMountRef = useRef(true);
  const focusLng = focus?.longitude;
  const focusLat = focus?.latitude;
  useEffect(() => {
    if (isMountRef.current) {
      isMountRef.current = false; // `initialViewState` already shows the mount's state.
      return;
    }
    const map = mapRef.current;
    if (!map) return;

    if (focusLng != null && focusLat != null) {
      const center: [number, number] = [focusLng, focusLat];
      if (returnToRef.current) {
        map.easeTo({ center, duration: CAMERA_MS });
        return;
      }
      const { lng, lat } = map.getCenter();
      returnToRef.current = { center: [lng, lat], zoom: map.getZoom() };
      map.flyTo({ center, zoom: focusZoom(map.getZoom()), duration: CAMERA_MS });
      return;
    }

    const returnTo = returnToRef.current;
    returnToRef.current = null;
    if (returnTo && returnTo !== "fleet") {
      map.flyTo({ ...returnTo, duration: CAMERA_MS });
      return;
    }
    const bounds = fleetBounds(vehiclesRef.current);
    if (returnTo === "fleet" && bounds) {
      map.fitBounds(bounds, { ...FIT_OPTIONS, duration: CAMERA_MS });
    }
  }, [focusLng, focusLat]);

  const pins = useMemo<FleetPinTarget[]>(
    () =>
      vehicles.flatMap((vehicle) =>
        vehicle.latitude == null || vehicle.longitude == null
          ? []
          : [
              {
                uuid: vehicle.uuid,
                lng: vehicle.longitude,
                lat: vehicle.latitude,
                status: vehicle.status,
                engine: vehicle.engineOn ? ("on" as const) : ("off" as const),
              },
            ],
      ),
    [vehicles],
  );

  /* Pin images are drawn on demand: the layer names the look it needs and
     Mapbox asks for it once. That also covers a theme switch (the theme is in
     the id) and a map instance reused from another page. The listener goes on
     before the layer exists — hence `pinsReady` — or the first pins would be
     laid out with no image. */
  const loadedMapRef = useRef<MapboxMap | null>(null);
  const [pinsReady, setPinsReady] = useState(false);
  const [overPin, setOverPin] = useState(false);
  /* The truck under the pointer — the topmost where pins overlap. Read back
     from the fleet, so a truck that leaves it (a filter, a refetch) takes its
     label with it. */
  const [hoveredUuid, setHoveredUuid] = useState<string | null>(null);
  const hovered = useMemo(
    () =>
      hoveredUuid
        ? vehicles.find(
            (vehicle) =>
              vehicle.uuid === hoveredUuid && vehicle.latitude != null && vehicle.longitude != null,
          )
        : undefined,
    [vehicles, hoveredUuid],
  );
  useFleetPins(pinsReady ? loadedMapRef.current : null, PIN_SOURCE_ID, pins);
  const addMissingPin = useCallback(({ id }: { id: string }) => {
    const map = loadedMapRef.current;
    const look = parseFleetPinImageId(id);
    if (!map || !look || map.hasImage(id)) return;
    const image = drawFleetPin(look);
    if (image) map.addImage(id, image, { pixelRatio: FLEET_PIN_PIXEL_RATIO });
  }, []);
  useEffect(
    () => () => {
      loadedMapRef.current?.off("styleimagemissing", addMissingPin);
    },
    [addMissingPin],
  );

  if (!MAPBOX_TOKEN || mapFailed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center gap-2 border border-dashed border-line bg-surface-tertiary text-sm text-label-tertiary",
          className,
        )}
      >
        <IconMarkerPin01 className="size-4" aria-hidden="true" />
        <span>
          {!MAPBOX_TOKEN
            ? "Set NEXT_PUBLIC_MAPBOX_TOKEN to enable the map"
            : "Map is temporarily unavailable"}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn("truck-map mapbox-fluid-canvas relative bg-surface-tertiary", className)}
    >
      <Map
        ref={mapRef}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={initialViewState}
        mapStyle={mapStyle}
        projection="mercator"
        maxBounds={NORTH_AMERICA_BOUNDS}
        minZoom={2.5}
        attributionControl={false}
        reuseMaps
        interactiveLayerIds={pinsReady ? [PIN_LAYER_ID] : undefined}
        cursor={overPin ? "pointer" : undefined}
        onMouseEnter={() => setOverPin(true)}
        onMouseLeave={() => {
          setOverPin(false);
          setHoveredUuid(null);
        }}
        onMouseMove={(event) => {
          const uuid = event.features?.[0]?.properties?.uuid;
          const next = typeof uuid === "string" ? uuid : null;
          setHoveredUuid((current) => (current === next ? current : next));
        }}
        onClick={(event) => {
          const uuid = event.features?.[0]?.properties?.uuid;
          if (typeof uuid === "string") onSelect?.(uuid);
        }}
        onLoad={(event) => {
          const map = event.target;
          loadedMapRef.current = map;
          map.off("styleimagemissing", addMissingPin);
          map.on("styleimagemissing", addMissingPin);
          setPinsReady(true);
        }}
        onError={(e) => {
          // Tile hiccups after the style is up are non-fatal; a failure before
          // the style ever loaded means the map stays blank — show the fallback.
          if (!mapRef.current?.isStyleLoaded()) {
            reportMapboxLoadError("fleet-map", e.error);
            setMapFailed(true);
          }
        }}
      >
        {pinsReady ? (
          <Source id={PIN_SOURCE_ID} type="geojson" data={NO_PINS} dynamic>
            <Layer
              id={PIN_LAYER_ID}
              type="symbol"
              layout={{
                "icon-image": fleetPinImageExpression(theme),
                "icon-offset": FLEET_PIN_ICON_OFFSET,
                "icon-allow-overlap": true,
                "icon-ignore-placement": true,
              }}
            />
          </Source>
        ) : null}
        {hovered ? (
          <Marker
            longitude={hovered.longitude!}
            latitude={hovered.latitude!}
            anchor="bottom"
            offset={FLEET_PIN_LABEL_OFFSET}
            style={{ pointerEvents: "none" }}
          >
            <FleetPinLabel number={hovered.number} status={hovered.status} />
          </Marker>
        ) : null}
      </Map>
    </div>
  );
}
