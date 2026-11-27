"use client";

import { useMemo, useRef, useState } from "react";
import Map, { Marker, type MapRef } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";

import { cn } from "@/shared/lib/cn";
import { env } from "@/shared/config/env";
import { reportMapboxLoadError } from "@/shared/lib/maps-monitoring";
import { useMapboxContainerResize } from "@/shared/hooks";
import { IconMarkerPin01 } from "@/shared/ui/icons";
import { BasemapTabs, useBasemap } from "@/shared/ui/vehicle-map-surface";

const MAPBOX_TOKEN = env.mapboxToken;

export interface ServiceMapPin {
  id: string;
  /** [lng, lat]. */
  coordinates: [number, number];
  selected?: boolean;
}

export interface ServiceMapProps {
  pins: ServiceMapPin[];
  onSelect?: (id: string) => void;
  className?: string;
}

/**
 * The rail's shop map (Figma 1877:149656): every service location as a red
 * pin, the selected one enlarged; clicking a pin selects its card. Same
 * Mapbox stack as the truck/trip maps.
 */
export default function ServiceMap({ pins, onSelect, className }: ServiceMapProps) {
  const mapRef = useRef<MapRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const { basemap, setBasemap, mapStyle } = useBasemap(mapRef);

  useMapboxContainerResize(mapRef, containerRef, Boolean(MAPBOX_TOKEN) && !mapFailed);

  /* Frame every pin with a little breathing room. */
  const initialViewState = useMemo(() => {
    if (pins.length === 0) return { longitude: -97, latitude: 38, zoom: 3.2 };
    const lngs = pins.map((pin) => pin.coordinates[0]);
    const lats = pins.map((pin) => pin.coordinates[1]);
    return {
      longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
      latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
      zoom: 9.5,
    };
  }, [pins]);

  if (!MAPBOX_TOKEN || mapFailed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center border border-dashed border-line bg-surface-tertiary text-sm text-label-tertiary",
          className,
        )}
      >
        {mapFailed
          ? "Map is temporarily unavailable"
          : "Set NEXT_PUBLIC_MAPBOX_TOKEN to enable the map"}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={cn("truck-map mapbox-fluid-canvas relative", className)}>
      <Map
        ref={mapRef}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={initialViewState}
        mapStyle={mapStyle}
        projection="mercator"
        minZoom={2.5}
        attributionControl={false}
        reuseMaps
        onError={(e) => {
          // Same rule as the truck/trip maps: a failure before the style loaded
          // leaves the surface blank — report once and show the fallback (F064).
          if (!mapRef.current?.isStyleLoaded()) {
            reportMapboxLoadError("service-map", e.error);
            setMapFailed(true);
          }
        }}
      >
        {pins.map((pin) => (
          <Marker
            key={pin.id}
            longitude={pin.coordinates[0]}
            latitude={pin.coordinates[1]}
            anchor="center"
            onClick={(event) => {
              event.originalEvent.stopPropagation();
              onSelect?.(pin.id);
            }}
          >
            {/* Halo + slow pulse waves on the selected pin — the trip/truck
                maps' active-pin language, tinted the rail's red. */}
            <span className="relative flex h-10 w-10 items-center justify-center text-accent-red">
              {pin.selected ? (
                <>
                  <span className="absolute inset-0 rounded-full bg-current opacity-20" />
                  <span
                    className="absolute inset-0 animate-ping rounded-full bg-current opacity-25"
                    style={{ animationDuration: "3s" }}
                  />
                  <span
                    className="absolute inset-0 animate-ping rounded-full bg-current opacity-20"
                    style={{ animationDuration: "3s", animationDelay: "1.5s" }}
                  />
                </>
              ) : null}
              <span
                className={cn(
                  "relative flex items-center justify-center rounded-full bg-current shadow-md transition-transform",
                  pin.selected ? "size-7" : "size-6",
                )}
              >
                <IconMarkerPin01 className="size-3.5 text-white" aria-hidden="true" />
              </span>
            </span>
          </Marker>
        ))}
      </Map>
      <div className="pointer-events-none absolute inset-0 bg-black/5" />
      <BasemapTabs
        value={basemap}
        onValueChange={setBasemap}
        className="absolute top-1 right-1 z-10"
      />
    </div>
  );
}
