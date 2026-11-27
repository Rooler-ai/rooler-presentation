"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { useTheme } from "next-themes";

import { cn } from "@/shared/lib/cn";
import { SegmentedControl, type SegmentedControlOption } from "@/shared/ui/segmented-control";

/** Which basemap a map surface is drawing. */
export type Basemap = "map" | "satellite";

const MAP_STYLE = "mapbox://styles/mapbox/standard";
/**
 * The imagery twin of the Standard basemap. Same style family, so route lines,
 * markers and any hand-added tilesets carry over a switch untouched — but it
 * draws satellite tiles and, unlike Standard, exposes no `lightPreset`.
 */
const SATELLITE_STYLE = "mapbox://styles/mapbox/standard-satellite";

export const basemapStyle = (basemap: Basemap): string =>
  basemap === "satellite" ? SATELLITE_STYLE : MAP_STYLE;

const BASEMAP_OPTIONS = [
  { value: "map", label: "Map" },
  { value: "satellite", label: "Satellite" },
] as const satisfies readonly SegmentedControlOption<Basemap>[];

/**
 * Basemap state for one map surface, plus the theme sync the Standard style
 * needs (`lightPreset` follows light/dark). Re-applied after every switch,
 * because loading a style resets its config; skipped on imagery, which has no
 * day/night presets and would only log a warning.
 *
 * Per mount by design: satellite answers a momentary question — "what is
 * actually at this stop?" — rather than being how the map is read all day.
 */
export function useBasemap(mapRef: RefObject<MapRef | null>) {
  const [basemap, setBasemap] = useState<Basemap>("map");
  const { resolvedTheme } = useTheme();
  const lightPreset = resolvedTheme === "dark" ? "night" : "day";

  useEffect(() => {
    const map = mapRef.current;
    if (!map || basemap !== "map") return;
    const apply = () => map.getMap().setConfigProperty("basemap", "lightPreset", lightPreset);
    if (map.isStyleLoaded()) apply();
    else map.once("style.load", apply);
  }, [lightPreset, basemap, mapRef]);

  return { basemap, setBasemap, mapStyle: basemapStyle(basemap) };
}

export interface BasemapTabsProps {
  value: Basemap;
  onValueChange: (next: Basemap) => void;
  /** Positioning; the tabs bring their own plate shadow. */
  className?: string;
}

/**
 * Map ⇄ Satellite tabs for a map's corner (Figma 3545:63913 puts them in the
 * top-right). 32px tall — the height the rest of the map chrome is built on —
 * and lifted off the tiles by the same soft shadow the readout plates use.
 */
export function BasemapTabs({ value, onValueChange, className }: BasemapTabsProps) {
  // Keeps the caller's `onValueChange` from having to be memoised for the
  // control's own sake.
  const handleChange = useCallback((next: Basemap) => onValueChange(next), [onValueChange]);
  return (
    <SegmentedControl
      value={value}
      onValueChange={handleChange}
      options={BASEMAP_OPTIONS}
      ariaLabel="Basemap"
      size="xs"
      className={cn(
        "pointer-events-auto shrink-0 shadow-[0px_0px_8px_0px_rgba(94,92,92,0.25)]",
        className,
      )}
    />
  );
}
