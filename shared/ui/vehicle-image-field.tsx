"use client";

import React, { useEffect, useMemo, useRef } from "react";

import { cn } from "@/shared/lib/cn";
import { showErrorToast } from "./toast-helpers";
import { IconEdit02, IconImage01 } from "@/shared/ui/icons";

/** The 220px frame both states share (Figma 1686:121906 / 1686:121931). */
const frameClass =
  "h-[220px] w-full shrink-0 overflow-hidden rounded-[14px] border border-line bg-surface";

/**
 * What the vehicle image endpoints accept. SVG is rejected server-side (400) —
 * it can execute script when served from our own domain — so it is kept out of
 * the picker too.
 */
export const VEHICLE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type VehicleImageFieldProps = {
  /** The picked file, previewed in place. */
  file: File | null;
  /** The empty state's invitation, e.g. "Truck image" / "Trailer image". */
  label: string;
  /** Alt text for the preview, e.g. "Truck photo". */
  alt: string;
  disabled?: boolean;
  onChange: (file: File) => void;
};

/**
 * A vehicle's photo well: an invitation while empty (icon + label in the brand
 * colour, Figma 1686:121906), the photo itself once picked — filling the frame
 * with an 8px inset, dimmed by a 20% scrim, with a 32px Edit button
 * bottom-right to replace it (Figma 1686:121931, and 2033:163499 for trailers).
 *
 * The file is held by the caller, not the form: the create payloads carry no
 * image, so the photo is its own call once the record has a uuid. Nothing is
 * resized or compressed first — the backend applies EXIF orientation, scales to
 * 1600px on the longest edge and re-encodes as JPEG.
 */
export function VehicleImageField({
  file,
  label,
  alt,
  disabled = false,
  onChange,
}: VehicleImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Revoked when the file changes or the field unmounts — an object URL pins
  // its blob in memory until it is.
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const pick = () => inputRef.current?.click();

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    // Reset first: picking the same file twice in a row fires no change event
    // otherwise, so a re-pick after a failed upload would look ignored.
    event.target.value = "";
    if (!picked) return;
    if (!VEHICLE_IMAGE_TYPES.includes(picked.type)) {
      showErrorToast("Pick a JPEG, PNG or WebP image");
      return;
    }
    onChange(picked);
  };

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={VEHICLE_IMAGE_TYPES.join(",")}
      className="hidden"
      onChange={handleInputChange}
      disabled={disabled}
    />
  );

  if (!previewUrl) {
    return (
      <>
        {input}
        <button
          type="button"
          onClick={pick}
          disabled={disabled}
          className={cn(
            frameClass,
            "flex cursor-pointer flex-col items-center justify-center gap-1.5",
            "transition-colors hover:bg-surface-secondary",
            "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-surface",
          )}
        >
          <IconImage01 className="size-5 text-primary" />
          <span className="text-sm leading-5 font-medium text-primary">{label}</span>
        </button>
      </>
    );
  }

  return (
    <div className={cn(frameClass, "p-2")}>
      {input}
      <div className="relative size-full overflow-hidden rounded-[10px]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a blob: object URL; nothing for the optimizer to do */}
        <img src={previewUrl} alt={alt} className="absolute inset-0 size-full object-cover" />
        {/* Keeps the Edit button legible over a bright photo. */}
        <div className="absolute inset-0 bg-black/20" aria-hidden />

        <button
          type="button"
          onClick={pick}
          disabled={disabled}
          aria-label={`Replace the ${alt.toLowerCase()}`}
          className={cn(
            "absolute right-2 bottom-2 flex size-8 cursor-pointer items-center justify-center",
            "rounded-[7px] border border-line bg-surface",
            "disabled:cursor-not-allowed disabled:opacity-60",
          )}
        >
          <IconEdit02 className="size-4 text-primary" />
        </button>
      </div>
    </div>
  );
}
