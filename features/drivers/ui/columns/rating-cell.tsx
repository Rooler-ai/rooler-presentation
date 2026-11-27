"use client";

import { RiStarFill } from "@remixicon/react";

/**
 * The 1–5 rating as one star plus the number. The detail page's five-star
 * `RatingComponent` is an editable radio group at 24px — far too tall for a
 * row, and the board is read-only anyway (rating is set from the driver page).
 */
export function RatingCell({ rating }: { rating: number }) {
  if (!rating) return <span className="text-sm text-muted-foreground">—</span>;

  return (
    <span className="inline-flex items-center gap-1 text-sm tabular-nums">
      <RiStarFill size={14} className="shrink-0 text-star" aria-hidden="true" />
      {rating}
    </span>
  );
}
