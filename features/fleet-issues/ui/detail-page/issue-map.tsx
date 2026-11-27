"use client";

import { useMemo } from "react";

import {
  MapLocationMarker,
  RouteMapSurface,
  type RouteMapPoint,
} from "@/shared/ui/vehicle-map-surface";
import { cn } from "@/shared/lib/cn";

import type { ShopPlaceRead } from "../../model/shop-types";
import { ShopPinMarker } from "./shops/shop-pin-marker";

export interface IssueMapProps {
  /**
   * The pin to frame: the SAVED pin in read mode, the DRAFT pin while editing.
   * Nullable — an issue may have no location yet, and a completed search can
   * outlive a pin that was cleared afterwards.
   */
  latitude: number | null;
  longitude: number | null;
  /**
   * Shops of the search currently open; `[]` when none. The caller MUST
   * memoize this array — see the camera note below.
   */
  places: ShopPlaceRead[];
  activePlaceId: string | null;
  /** The pick recorded on the search currently open, if it has one. */
  selectedPlaceId: string | null;
  /**
   * Whether that pick is the issue's LIVE choice. Searches are immutable, so an
   * older search keeps its `selected_place` after a newer one has replaced it —
   * without this the map would badge a superseded shop exactly like the real
   * choice while the list beside it reads "Previously selected".
   */
  isSelectionLive: boolean;
  /** The caller MUST `useCallback` this — it is baked into the marker nodes. */
  onActivate: (placeId: string) => void;
  /** Extra classes for the sizing wrapper, not for the surface itself. */
  className?: string;
}

/**
 * The one map on the issue detail page: where the truck is, and — once a search
 * has run — which shops are around it. There used to be two (a lone pin on the
 * Main tab, the results map on the Repair shops tab); with the tabs merged they
 * are the same surface, so drawing it twice would only re-create the split the
 * merge removed.
 *
 * The issue's own pin goes FIRST so the dispatcher reads distance at a glance;
 * the map answers "where", the list beside it answers "which".
 *
 * `fitBounds` collapses to a degenerate box for a single point and then clamps
 * to `maxZoom`, so `fitMaxZoom` IS the one-pin zoom level. A lone pin at 14 is
 * street level with no context around it, while a cluster of ten shops within a
 * few miles is a single blob below 14 — hence the two values.
 *
 * The frame matches the load-details map (`trip-map-section.tsx:596`/`:612`):
 * 340px, growing to 520px only on ultra-wide screens. `trip-map` is what hides
 * the Mapbox logo (`globals.css:337`) — `RouteMapSurface` only sets
 * `mapbox-fluid-canvas`. The surface fills the wrapper (`h-full`) so the dashed
 * no-data fallback, which receives the same className, occupies the identical
 * box and the layout never shifts.
 *
 * No `line` — these are alternatives, not a route.
 */
export function IssueMap({
  latitude,
  longitude,
  places,
  activePlaceId,
  selectedPlaceId,
  isSelectionLive,
  onActivate,
  className,
}: IssueMapProps) {
  /*
   * `RouteMapSurface` re-frames only when the COORDINATES change
   * (route-map-surface.tsx:84-108), so highlighting a pin no longer throws away
   * the operator's pan/zoom. This memo is still load-bearing for renders: the
   * panel watches the draft pin while editing, and rebuilding ten marker
   * elements on every keystroke is work nobody asked for.
   */
  const points = useMemo<RouteMapPoint[]>(() => {
    const issuePoints: RouteMapPoint[] =
      latitude == null || longitude == null
        ? []
        : [{ latitude, longitude, marker: <MapLocationMarker /> }];

    const shopPoints = places.flatMap<RouteMapPoint>((place) => {
      // Google occasionally returns a place without coordinates; it still
      // belongs in the list, it just cannot be drawn.
      if (place.lat == null || place.lng == null || !place.place_id) return [];
      const placeId = place.place_id;
      return [
        {
          latitude: place.lat,
          longitude: place.lng,
          marker: (
            <ShopPinMarker
              place={place}
              state={
                placeId === selectedPlaceId && isSelectionLive
                  ? "selected"
                  : placeId === activePlaceId
                    ? "active"
                    : placeId === selectedPlaceId
                      ? "superseded"
                      : "default"
              }
              onClick={() => onActivate(placeId)}
            />
          ),
        },
      ];
    });

    return [...issuePoints, ...shopPoints];
  }, [latitude, longitude, places, activePlaceId, selectedPlaceId, isSelectionLive, onActivate]);

  const hasShopPins = points.length > (latitude == null || longitude == null ? 0 : 1);

  return (
    <div className={cn("h-[340px] min-w-0 min-[1921px]:h-[520px]", className)}>
      <RouteMapSurface
        points={points}
        fitMaxZoom={hasShopPins ? 14 : 12}
        className="trip-map h-full w-full overflow-hidden rounded-xl border border-line"
      />
    </div>
  );
}
