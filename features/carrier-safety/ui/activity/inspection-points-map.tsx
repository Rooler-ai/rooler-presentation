"use client";

import { useMemo, useRef, useState } from "react";
import Map, { Layer, Marker, Popup, Source, type MapRef } from "react-map-gl/mapbox";
import type { ExpressionSpecification } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useTheme } from "next-themes";

import type { MapAddressPoint, MapPoint } from "@/shared/api/generated/models";
import { env } from "@/shared/config/env";
import { useMapboxContainerResize } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { NORTH_AMERICA_BOUNDS } from "@/shared/lib/geo";
import { reportMapboxLoadError } from "@/shared/lib/maps-monitoring";
import { IconMarkerPin01 } from "@/shared/ui/icons";
import { BasemapTabs, useBasemap } from "@/shared/ui/vehicle-map-surface";

import { DASH, formatDate } from "../../lib";
import {
  MAP_POINT_LOOKS,
  mapPointLook,
  mapPointsToGeoJson,
  type MapPointLook,
} from "./activity-format";

const MAPBOX_TOKEN = env.mapboxToken;

/** The lower 48 — FMCSA inspections are a US record. */
const US_BOUNDS: [[number, number], [number, number]] = [
  [-125, 24],
  [-66.5, 49.5],
];

const SOURCE_ID = "carrier-inspection-points";
const LAYER_ID = "carrier-inspection-points-layer";
const IS_CRASH: ExpressionSpecification = ["in", "crash_", ["get", "look"]];

export interface InspectionPointsMapProps {
  points: readonly MapPoint[];
  visible: ReadonlySet<MapPointLook>;
  hq?: MapAddressPoint | null;
  mailing?: MapAddressPoint | null;
  showHq: boolean;
  showMailing: boolean;
  className?: string;
}

/**
 * Mapbox paint can't read CSS variables, and the dark palette is `oklch()`,
 * which Mapbox can't parse either — so each token is painted once onto a 1px
 * canvas and read back as `rgb()`. Theme-aware without a colour in code.
 */
function resolveTokenColors(): { looks: Record<MapPointLook, string>; stroke: string } {
  const styles = getComputedStyle(document.documentElement);
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const resolve = (token: string) => {
    const value = styles.getPropertyValue(token).trim();
    if (!ctx || !value) return "gray";
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  };
  const looks = {} as Record<MapPointLook, string>;
  for (const { look, token } of MAP_POINT_LOOKS) looks[look] = resolve(token);
  return { looks, stroke: resolve("--surface") };
}

/**
 * Every inspection and crash as ONE GeoJSON source drawn by ONE circle layer
 * (a 5,000-point carrier stays a GPU layer, never 5,000 DOM markers). HQ and
 * mailing addresses are the only DOM markers. Locations are approximate — the
 * county's centre — and the hover card says so.
 */
export function InspectionPointsMap({
  points,
  visible,
  hq,
  mailing,
  showHq,
  showMailing,
  className,
}: InspectionPointsMapProps) {
  const mapRef = useRef<MapRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [hover, setHover] = useState<{ index: number; lng: number; lat: number } | null>(null);
  const { basemap, setBasemap, mapStyle } = useBasemap(mapRef);
  const { resolvedTheme } = useTheme();

  useMapboxContainerResize(mapRef, containerRef, Boolean(MAPBOX_TOKEN) && !mapFailed);

  const geojson = useMemo(() => mapPointsToGeoJson(points, visible), [points, visible]);

  const paint = useMemo(() => {
    // Re-read on a theme switch: the tokens change under `.dark`.
    void resolvedTheme;
    const { looks, stroke } = resolveTokenColors();
    const color = [
      "match",
      ["get", "look"],
      ...MAP_POINT_LOOKS.flatMap(({ look }) => [look, looks[look]]),
      looks.clean,
    ] as unknown as ExpressionSpecification;
    return { color, stroke };
  }, [resolvedTheme]);

  if (!MAPBOX_TOKEN || mapFailed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-surface-tertiary text-sm text-label-tertiary",
          className,
        )}
      >
        <IconMarkerPin01 className="size-4" aria-hidden />
        <span>
          {!MAPBOX_TOKEN
            ? "Set NEXT_PUBLIC_MAPBOX_TOKEN to enable the map"
            : "Map is temporarily unavailable"}
        </span>
      </div>
    );
  }

  const hovered = hover ? points[hover.index] : null;

  return (
    <div
      ref={containerRef}
      className={cn(
        "mapbox-fluid-canvas relative overflow-hidden rounded-lg bg-surface-tertiary",
        className,
      )}
    >
      <Map
        ref={mapRef}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={{ bounds: US_BOUNDS, fitBoundsOptions: { padding: 24 } }}
        mapStyle={mapStyle}
        projection="mercator"
        maxBounds={NORTH_AMERICA_BOUNDS}
        minZoom={2.5}
        attributionControl={false}
        reuseMaps
        interactiveLayerIds={[LAYER_ID]}
        cursor={hover ? "pointer" : undefined}
        onMouseMove={(event) => {
          const feature = event.features?.[0];
          const index = feature?.properties?.i;
          if (typeof index === "number" && feature?.geometry.type === "Point") {
            const [lng, lat] = feature.geometry.coordinates as [number, number];
            setHover((prev) => (prev?.index === index ? prev : { index, lng, lat }));
          } else {
            setHover(null);
          }
        }}
        onMouseLeave={() => setHover(null)}
        onError={(e) => {
          if (!mapRef.current?.isStyleLoaded()) {
            reportMapboxLoadError("carrier-inspection-map", e.error);
            setMapFailed(true);
          }
        }}
      >
        <Source id={SOURCE_ID} type="geojson" data={geojson}>
          <Layer
            id={LAYER_ID}
            type="circle"
            paint={{
              "circle-color": paint.color,
              // Crashes a touch larger so they read over the inspections around them.
              "circle-radius": [
                "interpolate",
                ["linear"],
                ["zoom"],
                3,
                ["case", IS_CRASH, 5, 3.5],
                8,
                ["case", IS_CRASH, 8, 6],
              ],
              "circle-opacity": 0.85,
              "circle-stroke-width": 0.75,
              "circle-stroke-color": paint.stroke,
            }}
          />
        </Source>
        {showHq && hq ? <AddressMarker point={hq} label="HQ" className="bg-accent-blue" /> : null}
        {showMailing && mailing ? (
          <AddressMarker point={mailing} label="Mailing" className="bg-accent-blue/50" />
        ) : null}
        {hover && hovered ? (
          <Popup
            longitude={hover.lng}
            latitude={hover.lat}
            closeButton={false}
            closeOnClick={false}
            offset={10}
            className="[&_.mapboxgl-popup-content]:rounded-lg [&_.mapboxgl-popup-content]:bg-surface [&_.mapboxgl-popup-content]:px-3 [&_.mapboxgl-popup-content]:py-2 [&_.mapboxgl-popup-tip]:hidden"
          >
            <PointCard point={hovered} />
          </Popup>
        ) : null}
      </Map>
      <BasemapTabs
        value={basemap}
        onValueChange={setBasemap}
        className="absolute top-2 right-2 z-10"
      />
    </div>
  );
}

function AddressMarker({
  point,
  label,
  className,
}: {
  point: MapAddressPoint;
  label: string;
  className: string;
}) {
  return (
    <Marker longitude={point.lon} latitude={point.lat} anchor="center">
      <span
        title={`${label}${point.address ? ` · ${point.address}` : ""} (approximate)`}
        className={cn("block size-3.5 rounded-full ring-2 ring-surface", className)}
      />
    </Marker>
  );
}

const LOOK_LABEL = Object.fromEntries(MAP_POINT_LOOKS.map((l) => [l.look, l.label])) as Record<
  MapPointLook,
  string
>;

function PointCard({ point }: { point: MapPoint }) {
  const place = [point.county, point.state].filter(Boolean).join(", ");
  const look = mapPointLook(point);
  return (
    <div className="min-w-[11rem] text-xs">
      <p className="font-medium text-label">
        {point.kind === "crash" ? "Crash" : "Inspection"} · {formatDate(point.date)}
      </p>
      <p className="text-label-secondary">{LOOK_LABEL[look]}</p>
      {point.kind === "inspection" && typeof point.violations === "number" ? (
        <p className="text-label-secondary">
          {point.violations} violation{point.violations === 1 ? "" : "s"}
        </p>
      ) : null}
      {point.kind === "crash" ? (
        <p className="text-label-secondary">
          {point.fatalities ?? DASH} fatalities · {point.injuries ?? DASH} injuries
        </p>
      ) : null}
      {point.location ? <p className="text-label-secondary">{point.location}</p> : null}
      <p className="mt-1 text-label-tertiary">
        Approximate — {point.precision === "state" ? "state" : "county"} centre
        {place ? ` (${place})` : ""}
      </p>
    </div>
  );
}
