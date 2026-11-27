"use client";

/**
 * `render_ui` artifact whitelist component — plots the flat `places` array
 * the deep agent's place-search tools return (see `search_places` in
 * docs/guides/deep-agent-api.md's tool surface) on the shared multi-pin map
 * surface. Lives beside `artifact-preview-components.tsx` rather than
 * `shared/` for the same reason that whitelist does: `shared/` cannot import
 * `features/`/`entities/`, and this is a Rooler-domain shape (an LLM-facing
 * prop contract), not a generic primitive.
 */
import { RouteMapSurface, type RouteMapPoint } from "@/shared/ui/vehicle-map-surface";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { IconMarkerPin01 } from "@/shared/ui/icons";

export interface PlacesMapPlace {
  name: string;
  address?: string;
  lat: number;
  lng: number;
  phone?: string;
  rating?: number;
}

export interface PlacesMapProps {
  places: PlacesMapPlace[];
  className?: string;
}

function PlaceMarker({ place }: { place: PlacesMapPlace }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex size-7 items-center justify-center rounded-full bg-accent-red text-white shadow-md">
          <IconMarkerPin01 className="size-4" aria-hidden="true" />
        </div>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-56 text-xs">
        <p className="font-medium">{place.name}</p>
        {place.address && <p className="text-label-tertiary">{place.address}</p>}
        {(place.phone || place.rating != null) && (
          <p className="text-label-tertiary">
            {[place.phone, place.rating != null ? `${place.rating}★` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

export function PlacesMap({ places, className }: PlacesMapProps) {
  const points: RouteMapPoint[] = places
    .filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))
    .map((place) => ({
      latitude: place.lat,
      longitude: place.lng,
      marker: <PlaceMarker place={place} />,
    }));

  return (
    <TooltipProvider>
      <RouteMapSurface points={points} className={className ?? "h-80 w-full rounded-lg"} />
    </TooltipProvider>
  );
}
