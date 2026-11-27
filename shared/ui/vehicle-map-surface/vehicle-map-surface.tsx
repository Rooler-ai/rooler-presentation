"use client";

import { useEffect, useRef, useState } from "react";
import Map, { Marker, type MapRef } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";

import { cn } from "@/shared/lib/cn";
import { env } from "@/shared/config/env";
import { NORTH_AMERICA_BOUNDS } from "@/shared/lib/geo";
import { reportMapboxLoadError } from "@/shared/lib/maps-monitoring";
import { useMapboxContainerResize } from "@/shared/hooks";
import { IconMarkerPin01 } from "@/shared/ui/icons";
import { BasemapTabs, useBasemap } from "./basemap";

import { MapVehicleMarker } from "./map-vehicle-marker";

const MAPBOX_TOKEN = env.mapboxToken;

export interface VehicleMapSurfaceProps {
  latitude: number | null;
  longitude: number | null;
  /** Sizes the map — the surface fills its container. */
  className?: string;
  zoom?: number;
  /**
   * Replaces the default live-position pin (halo + pulse) — e.g. the
   * inspection detail's red shield. Rendered at the position, anchor center.
   */
  marker?: React.ReactNode;
}

/**
 * Bare Mapbox surface with the truck's live-position pin (Figma 1706:123878:
 * a green halo around the solid pin) — no chrome, sized by the caller. Same
 * Mapbox stack as the load trip map (standard style, theme-synced light
 * preset, container-resize integration). Renders a dashed fallback when the
 * token or the position is missing.
 */
export function VehicleMapSurface({
  latitude,
  longitude,
  className,
  zoom = 11,
  marker,
}: VehicleMapSurfaceProps) {
  const mapRef = useRef<MapRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const { basemap, setBasemap, mapStyle } = useBasemap(mapRef);

  const hasPosition = latitude !== null && longitude !== null;

  useMapboxContainerResize(mapRef, containerRef, Boolean(MAPBOX_TOKEN) && !mapFailed);

  /* Follow the truck when a fresher telematics position arrives. */
  useEffect(() => {
    if (hasPosition) {
      mapRef.current?.easeTo({ center: [longitude, latitude], duration: 400 });
    }
  }, [latitude, longitude, hasPosition]);

  if (!MAPBOX_TOKEN || !hasPosition || mapFailed) {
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
              : "No location data available"}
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
        initialViewState={{ longitude, latitude, zoom }}
        mapStyle={mapStyle}
        projection="mercator"
        maxBounds={NORTH_AMERICA_BOUNDS}
        minZoom={2.5}
        attributionControl={false}
        reuseMaps
        onError={(e) => {
          // Tile hiccups after the style is up are non-fatal; a failure before
          // the style ever loaded means the map stays blank — show the fallback.
          if (!mapRef.current?.isStyleLoaded()) {
            reportMapboxLoadError("vehicle-map", e.error);
            setMapFailed(true);
          }
        }}
      >
        <Marker longitude={longitude} latitude={latitude} anchor="center">
          {marker ?? <MapVehicleMarker />}
        </Marker>
      </Map>
      {/* Subtle overlay matches the Figma frame's rgba(0,0,0,0.05) tint. */}
      <div className="pointer-events-none absolute inset-0 bg-black/5" />
      <BasemapTabs
        value={basemap}
        onValueChange={setBasemap}
        className="absolute top-1 right-1 z-10"
      />
    </div>
  );
}
