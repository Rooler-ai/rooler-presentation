"use client";

import { cn } from "@/shared/lib/cn";

import {
  formatDetourDuration,
  formatDetourMiles,
  pricingMarker,
  pricingTooltip,
  type ExcursionCost,
} from "../../model/trip-trail";

export interface DetourBadgeProps {
  /** What this excursion cost; `undefined` when it could not be priced. */
  cost: ExcursionCost | undefined;
  className?: string;
}

/**
 * The one thing Figma puts on screen for a wrong turn (2932:75241): what it
 * cost, as a red pill — miles in solid white, the time it burned at 70% behind
 * them. Rendered twice, so the two readings are the same object: pinned to the
 * map where the truck left the line, and on that excursion's row underneath.
 *
 * Since BAC-387 the numbers are usually the backend's own, computed once when
 * the truck rejoined and immutable after — so the pill carries no marker at
 * all. `≈` survives only for rows that closed before pricing shipped, and `≥`
 * says a telematics feed straight-lined the path between ten-minute polls
 * (the backend's off-route contract — `docs/guides/load-map-layers.md`).
 *
 * White on both themes on purpose — the plate is a fixed red, so the label
 * rides the pill and not the page surface.
 */
export function DetourBadge({ cost, className }: DetourBadgeProps) {
  const shell = cn(
    "flex items-center rounded-[12px] bg-accent-red px-2 py-0.5 text-[10px] leading-[14px] font-bold whitespace-nowrap text-white",
    className,
  );

  /* An excursion the truck is still on has nothing to price yet, and rule 3 is
     explicit that it must not borrow the estimate: a number that will change
     is worse than the word that says it is not final. */
  if (cost?.pricing === "ongoing") {
    return (
      <span title={pricingTooltip(cost)} className={shell}>
        ongoing
      </span>
    );
  }

  const miles = cost?.extraMiles;
  const seconds = cost?.lostSeconds;

  return (
    <span title={cost ? pricingTooltip(cost) : undefined} className={shell}>
      {/* An excursion with no planned line to measure against still happened —
          it just has no price, and a dash says that without inventing one. */}
      {miles == null ? "—" : `${cost ? pricingMarker(cost) : ""}+${formatDetourMiles(miles)}`}
      {seconds == null ? null : (
        <span className="text-white/70">&nbsp;({formatDetourDuration(seconds)})</span>
      )}
    </span>
  );
}
