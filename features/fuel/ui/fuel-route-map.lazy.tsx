"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import {
  ChevronDownIcon,
  GripVertical,
  Navigation,
  Plus,
  Route,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { env } from "@/shared/config/env";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { LazyBoundary } from "@/shared/ui/error-boundary";

function WaypointRowFallback({ label }: { label: string }) {
  return (
    <div className="flex items-end gap-1.5">
      <span className="mb-1.5 text-muted-foreground flex-shrink-0">
        <GripVertical className="h-4 w-4" />
      </span>
      <div className="flex flex-col gap-1 flex-1 min-w-0">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <div className="relative">
          <Input className="h-8 text-sm pr-7" placeholder={label} value="" readOnly />
        </div>
      </div>
      <span className="mb-1.5 flex-shrink-0 opacity-0">
        <Trash2 className="h-4 w-4" />
      </span>
    </div>
  );
}

function FuelRouteMapFallback() {
  // The real component renders nothing without the Maps API key.
  if (!env.googleMapsApiKey) return null;

  return (
    <div className="border border-border rounded-md p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Route className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Plan Fuel Route</span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <Button
              variant="outline"
              className="w-full justify-between border-input bg-background px-3 font-normal hover:bg-background"
            >
              <span className="truncate text-muted-foreground">Select driver (optional)</span>
              <ChevronDownIcon
                size={16}
                className="shrink-0 text-muted-foreground/80"
                aria-hidden="true"
              />
            </Button>
          </div>
          <Button variant="outline" size="sm" className="h-9 px-2.5 shrink-0 gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="text-xs hidden sm:inline">Settings</span>
          </Button>
          <Button size="sm" className="h-9 text-sm shrink-0">
            <Navigation className="h-3.5 w-3.5 mr-1.5" />
            Plan Route
          </Button>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Stops</Label>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Plus className="h-3 w-3" />
              Add stop
            </span>
          </div>
          <WaypointRowFallback label="Origin" />
          <WaypointRowFallback label="Destination" />
        </div>
      </div>
    </div>
  );
}

/**
 * Lazy `FuelRouteMap` — keeps `@vis.gl/react-google-maps` (and the dnd-kit
 * waypoint editor) out of eagerly-loaded chunks; the Google Maps bundle
 * downloads only when the fuel page actually renders the planner. The loading
 * fallback reproduces the empty planner form's exact footprint (header row,
 * h-9 controls row, two h-8 waypoint inputs) so layout does not shift.
 */
const FuelRouteMapChunk = dynamic(
  () => import("./fuel-route-map").then((mod) => mod.FuelRouteMap),
  {
    ssr: false,
    loading: () => <FuelRouteMapFallback />,
  },
);

/**
 * A chunk that fails to load (deploy skew) is reported as the planner and
 * marked in place — the compact strip is bordered like the planner box, so
 * the page below does not move (F065).
 */
export function FuelRouteMap(props: ComponentProps<typeof FuelRouteMapChunk>) {
  return (
    <LazyBoundary name="fuel-route-map">
      <FuelRouteMapChunk {...props} />
    </LazyBoundary>
  );
}
