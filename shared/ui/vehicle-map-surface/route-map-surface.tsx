"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Map, { Layer, Marker, Source, type MapRef } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";

import { cn } from "@/shared/lib/cn";
import { env } from "@/shared/config/env";
import { NORTH_AMERICA_BOUNDS } from "@/shared/lib/geo";
import { reportMapboxLoadError } from "@/shared/lib/maps-monitoring";
import { useMapboxContainerResize } from "@/shared/hooks";
import { IconMarkerPin01 } from "@/shared/ui/icons";
import { BasemapTabs, useBasemap } from "./basemap";

const MAPBOX_TOKEN = env.mapboxToken;

export interface RouteMapPoint {
  latitude: number;
  longitude: number;
  /** Rendered at the position, anchor center. */
  marker: React.ReactNode;
}

export interface RouteMapSurfaceProps {
  /** In route order; the camera fits them all. Empty → dashed placeholder. */
  points: RouteMapPoint[];
  /**
   * Polyline drawn under the markers (`[lng, lat][]` — e.g. from
   * `useDrivingRoute`). Omit for pins-only.
   */
  line?: [number, number][];
  /** Mapbox paint can't read CSS vars — a literal color; brand primary by default. */
  lineColor?: string;
  /** Sizes the map — the surface fills its container. */
  className?: string;
  /** Placeholder text while the caller is still resolving coordinates. */
  resolvingLabel?: string;
  isResolving?: boolean;
  /**
   * Cap on how far `fitBounds` may zoom in. 11 suits points spread across a
   * lane; a tight cluster — ten repair shops within a few miles — is one blob
   * at that cap and needs more.
   */
  fitMaxZoom?: number;
}

/**
 * Multi-pin sibling of `VehicleMapSurface`: the same bare Mapbox surface
 * (standard style, theme-synced light preset, resize integration, dashed
 * fallback), but framing SEVERAL markers — a tender's stops, a route preview —
 * instead of following one live position.
 */
export function RouteMapSurface({
  points,
  line,
  lineColor = "#1f7bd1",
  className,
  resolvingLabel = "Locating stops…",
  isResolving = false,
  fitMaxZoom = 11,
}: RouteMapSurfaceProps) {
  const mapRef = useRef<MapRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const { basemap, setBasemap, mapStyle } = useBasemap(mapRef);

  useMapboxContainerResize(mapRef, containerRef, Boolean(MAPBOX_TOKEN) && !mapFailed);

  /*
   * The extents are recomputed every render — a handful of points, nothing to
   * memoize — but the bounds ARRAY is memoized on those four NUMBERS, never on
   * the `points` identity. A marker that merely changes appearance (a shop pin
   * highlighting when its row is opened) rebuilds `points` without moving
   * anything, and framing the camera off the array identity would throw away
   * the operator's pan/zoom on every such click.
   */
  let [minLng, minLat, maxLng, maxLat] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of points) {
    minLng = Math.min(minLng, p.longitude);
    minLat = Math.min(minLat, p.latitude);
    maxLng = Math.max(maxLng, p.longitude);
    maxLat = Math.max(maxLat, p.latitude);
  }
  const bounds = useMemo(
    () =>
      Number.isFinite(minLng)
        ? ([
            [minLng, minLat],
            [maxLng, maxLat],
          ] as [[number, number], [number, number]])
        : null,
    [minLng, minLat, maxLng, maxLat],
  );

  /* Re-frame when the point set changes (stops geocode in one by one). */
  useEffect(() => {
    if (bounds) {
      mapRef.current?.fitBounds(bounds, { padding: 56, maxZoom: fitMaxZoom, duration: 400 });
    }
  }, [bounds, fitMaxZoom]);

  if (!MAPBOX_TOKEN || !points.length || mapFailed) {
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
            : mapFailed
              ? "Map is temporarily unavailable"
              : isResolving
                ? resolvingLabel
                : "No location data available"}
        </span>
      </div>
    );
  }

  const first = points[0]!;

  return (
    <div
      ref={containerRef}
      className={cn("mapbox-fluid-canvas relative bg-surface-tertiary", className)}
    >
      <Map
        ref={mapRef}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={
          bounds
            ? { bounds, fitBoundsOptions: { padding: 56, maxZoom: fitMaxZoom } }
            : { longitude: first.longitude, latitude: first.latitude, zoom: 8 }
        }
        mapStyle={mapStyle}
        projection="mercator"
        maxBounds={NORTH_AMERICA_BOUNDS}
        minZoom={2.5}
        attributionControl={false}
        reuseMaps
        onError={(e) => {
          if (!mapRef.current?.isStyleLoaded()) {
            reportMapboxLoadError("route-map", e.error);
            setMapFailed(true);
          }
        }}
      >
        {line && line.length > 1 ? (
          <Source
            id="route-map-line"
            type="geojson"
            data={{
              type: "Feature",
              properties: {},
              geometry: { type: "LineString", coordinates: line },
            }}
          >
            <Layer
              id="route-map-line-layer"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": lineColor, "line-width": 3, "line-opacity": 0.85 }}
            />
          </Source>
        ) : null}
        {points.map((point, index) => (
          <Marker
            key={`${point.longitude},${point.latitude},${index}`}
            longitude={point.longitude}
            latitude={point.latitude}
            anchor="center"
          >
            {point.marker}
          </Marker>
        ))}
      </Map>
      <BasemapTabs
        value={basemap}
        onValueChange={setBasemap}
        className="absolute top-1 right-1 z-10"
      />
    </div>
  );
}
