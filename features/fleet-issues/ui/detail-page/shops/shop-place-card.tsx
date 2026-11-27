"use client";

import type { ReactNode } from "react";

import { OutlineStatusBadge } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  IconAlertTriangle,
  IconChevronDown,
  IconPhone,
  IconShare04,
  IconStar01,
} from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import { haversineMiles } from "@/shared/lib/geo";
import {
  TriggerVoiceCallButton,
  recipientPhones,
  type TriggerCallOwner,
} from "@/entities/voice-assistant";

import type { ShopPlaceRead } from "../../../model/shop-types";

/**
 * The expanded card's footer buttons (Figma 3282:72864): 36px outline, radius
 * 12, 20px icons. One class for Call / Maps / the quote action so the shops
 * column and the rail cannot drift.
 */
export const shopCardActionClass = "h-9 rounded-xl px-2 [&_svg]:size-5";

/**
 * "Call" = an AI call through the company's assistants (/agents/assistants) —
 * there is no `tel:` dialer on this page. Opens the "Trigger AI call" dialog
 * with the shop's number locked and the issue attached as owner; hides itself
 * without `voice:call`. Shows the "no phone" note when Google gave none.
 */
export function ShopCardCallButton({
  place,
  owner,
}: {
  place: ShopPlaceRead;
  owner: TriggerCallOwner;
}) {
  if (!place.phone) {
    return <span className="self-center text-xs text-label-tertiary">No phone from Google</span>;
  }
  return (
    <TriggerVoiceCallButton
      owner={owner}
      presetToNumbers={recipientPhones(place.phone)}
      label="Call"
      variant="outline"
      size="default"
      icon={IconPhone}
      className={shopCardActionClass}
    />
  );
}

/** "Maps" — opens the place on Google Maps in a new tab; nothing without a url. */
export function ShopCardMapsButton({ mapsUrl }: { mapsUrl: string | null | undefined }) {
  if (!mapsUrl) return null;
  return (
    <Button variant="outline" asChild className={shopCardActionClass}>
      <a href={mapsUrl} target="_blank" rel="noreferrer">
        <IconShare04 aria-hidden="true" />
        Maps
      </a>
    </Button>
  );
}

/** Google's `business_status`, in words a dispatcher can act on. */
export const CLOSED_LABELS: Record<string, string> = {
  CLOSED_TEMPORARILY: "Temporarily closed",
  CLOSED_PERMANENTLY: "Permanently closed",
};

/**
 * Crow-flies distance from the issue's pin to the place, or null when either
 * side has no coordinates. Never presented as a drive — there is no routing
 * here, hence the "direct" qualifier wherever it is shown.
 */
export function shopDirectMiles(
  issue: { latitude?: number | null; longitude?: number | null },
  place: ShopPlaceRead,
): number | null {
  if (issue.latitude == null || issue.longitude == null) return null;
  if (place.lat == null || place.lng == null) return null;
  return haversineMiles(
    { lat: issue.latitude, lon: issue.longitude },
    { lat: place.lat, lon: place.lng },
  );
}

export interface ShopPlaceCardProps {
  place: ShopPlaceRead;
  /** Straight-line miles from the issue's pin; null hides the segment. */
  miles: number | null;
  /** Status pills — rendered as the body's last row (Figma ActivityCard). */
  badge?: ReactNode;
  /** An extra body line between the meta row and the badges (e.g. the quote). */
  extraLine?: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  /** Rendered under a top rule only while expanded. */
  footer?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * One repair shop as a card (Figma ActivityCard 3282:73245 collapsed /
 * 3282:72852 expanded): name + chevron, address, then the "★ 3.6 (141) | 15.9
 * mi direct | +1 …" meta row. The same card serves the shops column's result
 * list and the rail's activity block — the consumers differ only in the
 * `badge` / `footer` / `extraLine` slots, and both build the footer from
 * {@link ShopCardCallButton} / {@link ShopCardMapsButton} /
 * {@link shopCardActionClass}, so the two columns cannot drift.
 */
export function ShopPlaceCard({
  place,
  miles,
  badge,
  extraLine,
  expanded,
  onToggle,
  footer,
  disabled,
  className,
}: ShopPlaceCardProps) {
  const closedLabel = place.business_status ? CLOSED_LABELS[place.business_status] : undefined;

  return (
    <li
      className={cn(
        "overflow-hidden rounded-xl border border-line bg-surface",
        expanded && "border-primary-disabled",
        className,
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-expanded={expanded}
        className={cn(
          "flex w-full flex-col bg-surface p-2 text-left disabled:cursor-default",
          expanded ? "gap-1" : "gap-2",
        )}
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="truncate text-base/5 font-medium text-label">
            {place.name ?? "Unnamed shop"}
          </span>
          <IconChevronDown
            className={cn(
              "size-5 shrink-0 text-label-tertiary transition-transform",
              expanded && "rotate-180",
            )}
            aria-hidden="true"
          />
        </div>

        {/* Wraps on purpose — an address cut short is the part you needed. */}
        <p className="text-sm/5 text-label-secondary">
          {place.address ?? "No address from Google"}
        </p>

        <div className="flex flex-wrap items-center gap-2.5 text-sm/5 text-label-tertiary">
          <span className="inline-flex items-center gap-2">
            <IconStar01 className="size-3.5 fill-star text-star" aria-hidden="true" />
            {place.rating != null ? (
              <>
                <span className="text-label">{place.rating.toFixed(1)}</span>
                {place.rating_count != null ? <span>({place.rating_count})</span> : null}
              </>
            ) : (
              <span>No rating</span>
            )}
          </span>
          {miles != null ? (
            <>
              <span className="h-3 w-px bg-line" aria-hidden="true" />
              <span>{miles.toFixed(1)} mi direct</span>
            </>
          ) : null}
          {place.phone ? (
            <>
              <span className="h-3 w-px bg-line" aria-hidden="true" />
              <span>{place.phone}</span>
            </>
          ) : null}
        </div>

        {extraLine}

        {badge || closedLabel ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {badge}
            {closedLabel ? (
              /* Picking a closed shop is the mistake this screen exists to prevent. */
              <OutlineStatusBadge
                label={closedLabel}
                wide
                className="text-accent-red"
                icon={IconAlertTriangle}
              />
            ) : null}
          </div>
        ) : null}
      </button>

      {expanded && footer ? (
        <div className="flex items-center justify-between gap-2 border-t border-line p-2">
          {footer}
        </div>
      ) : null}
    </li>
  );
}
