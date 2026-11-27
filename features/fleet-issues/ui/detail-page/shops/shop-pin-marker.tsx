"use client";

import { MapRepairMarker } from "@/shared/ui/vehicle-map-surface";
import { IconCheck } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import type { ShopPlaceRead } from "../../../model/shop-types";

export interface ShopPinMarkerProps {
  place: ShopPlaceRead;
  /**
   * `active` = the row the dispatcher is reading; `selected` = the shop this
   * issue is going to; `superseded` = a pick from an older search that a newer
   * one has replaced. The last one must NOT look like `selected` — two green
   * checks on one map would each claim to be the current choice.
   */
  state: "default" | "active" | "selected" | "superseded";
  onClick: () => void;
}

/**
 * A repair shop on the results map: the shared red-wrench marker (the app-wide
 * vocabulary for "repair happens here") with the two states this map needs.
 *
 * The click target lives INSIDE the marker rather than on the map:
 * `RouteMapSurface` renders `point.marker` inside a Mapbox `<Marker>` and
 * exposes neither an `onMarkerClick` nor a popup layer, so a pin that answers
 * to the pointer has to be a button itself. The name and rating ride on
 * `title`/`aria-label` — a pin has no room for either, and the list below
 * carries the full record.
 *
 * Own file so importing it never pulls `react-map-gl` into an eager chunk
 * (same reason the shared markers live outside their surface).
 */
export function ShopPinMarker({ place, state, onClick }: ShopPinMarkerProps) {
  const name = place.name ?? "Repair shop";
  const rated =
    place.rating != null
      ? `${name} — rated ${place.rating}${place.rating_count ? ` from ${place.rating_count} reviews` : ""}`
      : name;
  /* The ring and the check badge are the only thing that separates the chosen
     shop from a superseded one; say it in words too, or the two pins are
     identical to a screen reader. */
  const label =
    state === "selected"
      ? `${rated} — selected shop`
      : state === "superseded"
        ? `${rated} — previously selected`
        : rated;

  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={state === "active" || state === "selected"}
      className={cn(
        "cursor-pointer rounded-full transition-transform outline-none",
        "focus-visible:ring-2 focus-visible:ring-primary",
        state === "active" && "scale-115 ring-2 ring-primary",
        state === "selected" && "scale-115 ring-2 ring-accent-green",
        /* Muted, and never scaled up: a superseded pick is history, so it is
           marked but not promoted — the same demotion the list gives its
           "Previously selected" badge. */
        state === "superseded" && "ring-2 ring-label-tertiary",
      )}
    >
      <span className="relative block">
        <MapRepairMarker />
        {state === "selected" || state === "superseded" ? (
          <span
            className={cn(
              "absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full",
              state === "selected" ? "bg-accent-green" : "bg-label-tertiary",
            )}
          >
            <IconCheck className="size-3 text-white" aria-hidden="true" />
          </span>
        ) : null}
      </span>
    </button>
  );
}
