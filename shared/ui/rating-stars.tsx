"use client";

import { useState } from "react";
import { Star } from "lucide-react";

import { cn } from "@/shared/lib/cn";

export interface RatingStarsProps {
  rating: number | null | undefined;
  /** Total star count — default 5. */
  outOf?: number;
  className?: string;
  /**
   * Makes the stars a picker: a click sets that many (1–`outOf`), hovering
   * previews it. Without it the stars are a read-only meter.
   */
  onChange?: (rating: number) => void;
  /** Picker only — inert while a save is in flight. */
  disabled?: boolean;
  /** Picker only — names the group for a screen reader ("Rating"). */
  label?: string;
}

const starClass = (filled: boolean) =>
  cn("h-3.5 w-3.5", filled ? "fill-star text-star" : "fill-transparent text-muted-foreground/40");

/**
 * Compact star meter for a 1–5 rating (Figma "Stars", 14px, the `star`
 * token). The display twin of `shared/ui/rating`'s `RatingComponent`, whose
 * 24px radio group is too tall for a table row or a `DetailSideCardRow`.
 * Renders an em dash when there is no rating; with `onChange` it is a picker
 * at the same size instead (empty stars when there is none yet).
 */
export function RatingStars({
  rating,
  outOf = 5,
  className,
  onChange,
  disabled,
  label = "Rating",
}: RatingStarsProps) {
  if (onChange) {
    return (
      <RatingStarsPicker
        rating={rating}
        outOf={outOf}
        className={className}
        onChange={onChange}
        disabled={disabled}
        label={label}
      />
    );
  }
  if (rating === null || rating === undefined) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  const clamped = Math.max(0, Math.min(outOf, Math.round(rating)));
  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      aria-label={`Rating ${clamped} of ${outOf}`}
    >
      {Array.from({ length: outOf }).map((_, i) => (
        <Star key={i} className={starClass(i < clamped)} aria-hidden />
      ))}
    </span>
  );
}

function RatingStarsPicker({
  rating,
  outOf,
  className,
  onChange,
  disabled,
  label,
}: Required<Pick<RatingStarsProps, "outOf" | "onChange" | "label">> &
  Pick<RatingStarsProps, "rating" | "className" | "disabled">) {
  const [hover, setHover] = useState<number | null>(null);
  const current = Math.max(0, Math.min(outOf, Math.round(rating ?? 0)));
  const shown = disabled ? current : (hover ?? current);

  return (
    <span
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cn("inline-flex items-center gap-0.75", className)}
      onMouseLeave={() => setHover(null)}
    >
      {Array.from({ length: outOf }).map((_, i) => {
        const value = i + 1;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={value === current}
            aria-label={`${value} star${value === 1 ? "" : "s"}`}
            disabled={disabled}
            onMouseEnter={() => setHover(value)}
            onFocus={() => setHover(value)}
            onBlur={() => setHover(null)}
            onClick={() => {
              if (value !== current) onChange(value);
            }}
            className="flex rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-primary enabled:cursor-pointer disabled:cursor-default"
          >
            <Star className={starClass(i < shown)} aria-hidden />
          </button>
        );
      })}
    </span>
  );
}
