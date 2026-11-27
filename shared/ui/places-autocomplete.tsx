"use client";

import { useEffect, useRef } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { X } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Input } from "@/shared/ui/components/input";

export interface PlaceSelection {
  lat: number;
  lng: number;
  label: string;
}

export interface PlacesAutocompleteProps {
  /** Currently selected label (`""` = nothing selected). Resetting it to `""` clears the input. */
  value: string;
  onSelect: (place: PlaceSelection) => void;
  /** Called when the user empties the input or clicks the clear (×) button. */
  onClear: () => void;
  /**
   * Free-typed text, keystroke by keystroke (empty text still reports through
   * `onClear`). For callers whose field accepts a plain name as well as a
   * geocoded place; omit to keep typing local like a pure search box.
   */
  onInputChange?: (text: string) => void;
  /** Blur of the underlying input — fires before a suggestion click lands. */
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  /** Extra classes merged onto the underlying `Input` (base: `h-8 text-sm pr-7`). */
  className?: string;
}

/**
 * Google Places address autocomplete input with a clear (×) button.
 * Must be rendered under a `@vis.gl/react-google-maps` `APIProvider`.
 */
export function PlacesAutocomplete({
  value,
  onSelect,
  onClear,
  onInputChange,
  onBlur,
  placeholder = "Search address...",
  disabled,
  className,
}: PlacesAutocompleteProps) {
  const placesLibrary = useMapsLibrary("places");
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!placesLibrary || !inputRef.current) return;
    autocompleteRef.current = new placesLibrary.Autocomplete(inputRef.current, {
      fields: ["geometry", "formatted_address"],
    });
    const listener = autocompleteRef.current.addListener("place_changed", () => {
      const place = autocompleteRef.current!.getPlace();
      if (!place.geometry?.location) return;
      const label = place.formatted_address || "";
      onSelectRef.current({
        lat: place.geometry.location.lat(),
        lng: place.geometry.location.lng(),
        label,
      });
      if (inputRef.current) inputRef.current.value = label;
    });
    return () => {
      google.maps.event.removeListener(listener);
    };
  }, [placesLibrary]);

  useEffect(() => {
    if (!value && inputRef.current) inputRef.current.value = "";
  }, [value]);

  return (
    <div className="relative">
      <Input
        ref={inputRef}
        defaultValue={value}
        placeholder={placeholder}
        disabled={disabled}
        className={cn("h-8 text-sm pr-7", className)}
        onChange={(e) => {
          if (!e.target.value) onClear();
          else onInputChange?.(e.target.value);
        }}
        onBlur={onBlur}
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            if (inputRef.current) inputRef.current.value = "";
            onClear();
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
