"use client";

import { useState } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";

import { env } from "@/shared/config/env";
import { PlacesAutocomplete } from "@/shared/ui";

export interface IssueLocationPickerProps {
  latitude: string;
  longitude: string;
  /** Both halves always travel together — see the note below. */
  onChange: (next: { latitude: string; longitude: string }) => void;
  placeholder?: string;
  className?: string;
}

/**
 * One address search standing in for the whole lat/lng pair, shared by the
 * create form and the detail page's edit mode.
 *
 * The pair is the point: picking a place writes both halves in the same call
 * and clearing empties both, so the two are never reachable separately. The API
 * rejects half a coordinate, and the two forms would otherwise each have to be
 * trusted to keep them in step.
 *
 * Chrome is deliberately NOT included — the create form labels its fields with
 * `FormLabel`, the edit mode floats them. Callers wrap this in their own
 * `FormItem`; only the pair-writing lives here.
 *
 * There is no click-to-place map primitive in this repo, and search is what an
 * operator has anyway: they know the truck is "at the Pilot on I-80", not that
 * it is at 41.2565 / -95.9345.
 */
export function IssueLocationPicker({
  latitude,
  longitude,
  onChange,
  placeholder = "Search address…",
  className,
}: IssueLocationPickerProps) {
  // The chosen place's text lives only for this mount — the backend stores
  // coordinates, not the label Google showed. Rather than leave the box blank
  // for a pin set in an earlier session (the work order card's long-standing
  // wart), fall back to showing the stored coordinates: ugly, but it answers
  // "is there a pin?" without making the operator search again to find out.
  const [label, setLabel] = useState("");
  const storedPin = hasDraftPin(latitude, longitude)
    ? `${latitude.trim()}, ${longitude.trim()}`
    : null;

  return (
    <APIProvider apiKey={env.googleMapsApiKey ?? ""}>
      <PlacesAutocomplete
        value={label}
        placeholder={!label && storedPin ? storedPin : placeholder}
        className={className}
        onSelect={(place) => {
          setLabel(place.label);
          onChange({ latitude: String(place.lat), longitude: String(place.lng) });
        }}
        onClear={() => {
          setLabel("");
          onChange({ latitude: "", longitude: "" });
        }}
      />
    </APIProvider>
  );
}

/** Whether a draft's two string halves add up to a usable pin. */
export const hasDraftPin = (latitude: string, longitude: string): boolean =>
  Boolean(latitude.trim()) && Boolean(longitude.trim());
