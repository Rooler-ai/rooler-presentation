"use client";

import { useEffect, useMemo } from "react";
import Image from "next/image";

import { cn } from "@/shared/lib/cn";
import { IconTrash01, IconUploadCloud01 } from "@/shared/ui/icons";

export type FactorImageWellProps = {
  label: "Stamp" | "Logo";
  /** The stored image — shown unless a pending `file` overrides it. */
  url?: string | null;
  /** A picked-but-not-yet-uploaded file (the form drawer) — previewed from memory. */
  file?: File | null;
  factorName: string;
  disabled: boolean;
  /** Undefined when the viewer may not update the factor — the well is then read-only. */
  onPick?: () => void;
  onRemove?: () => void;
  /** The outer label + frame column; the card keeps it `shrink-0`, the drawer stretches it. */
  className?: string;
  /** Frame size — 110×110 on the card (Figma 3868:80583), full-width in the drawer (3874:81231). */
  frameClassName?: string;
};

/**
 * Stamp / Logo image well: a dashed "Click to upload" tile while empty; once
 * set, the image edge to edge with a trash under a 20% scrim on hover
 * (Figma 3868:80610). Remove, then upload again to replace.
 */
export const FactorImageWell = ({
  label,
  url,
  file,
  factorName,
  disabled,
  onPick,
  onRemove,
  className,
  frameClassName = "size-[110px]",
}: FactorImageWellProps) => {
  const interactive = Boolean(onPick) && !disabled;
  const kind = label.toLowerCase();
  // A picked file is previewed straight from memory; the object URL lives as
  // long as the file does.
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );
  const shownUrl = previewUrl ?? url ?? null;

  const frameClass = cn(
    "relative flex flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border border-line text-center",
    frameClassName,
  );

  return (
    <div className={cn("flex shrink-0 flex-col gap-1", className)}>
      <span className="text-sm/5 font-medium text-label-secondary">{label}</span>
      {shownUrl ? (
        <div className={cn(frameClass, "group bg-surface")}>
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- a blob: object URL; nothing for the optimizer to do
            <img
              src={previewUrl}
              alt={`${factorName} ${kind}`}
              className="absolute inset-0 size-full object-cover"
            />
          ) : (
            <Image
              src={shownUrl}
              alt={`${factorName} ${kind}`}
              fill
              className="object-cover"
              sizes="220px"
              unoptimized
            />
          )}
          {onRemove ? (
            <button
              type="button"
              onClick={onRemove}
              disabled={disabled}
              aria-label={`Remove ${factorName} ${kind}`}
              title={`Remove ${kind}`}
              className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/20 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 disabled:cursor-default"
            >
              <IconTrash01 className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={onPick}
          disabled={!interactive}
          aria-label={`Upload ${factorName} ${kind}`}
          className={cn(
            frameClass,
            "border-dashed bg-surface-card",
            interactive ? "cursor-pointer hover:bg-surface-secondary" : "cursor-default",
          )}
        >
          <IconUploadCloud01 className="size-4 text-label-secondary" aria-hidden />
          <span className="text-xs/[18px] font-medium text-label-tertiary">
            Click to upload
            <br />
            jpg, jpeg, png
          </span>
        </button>
      )}
    </div>
  );
};
