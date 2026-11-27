"use client";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { OutlineStatusBadge } from "@/shared/ui";
import { IconEye } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import type { TriggerCallOwner } from "@/entities/voice-assistant";

import type { ShopPlaceRead, ShopSearchRead } from "../../../model/shop-types";
import { isPlaceViewed } from "../../../lib/shop-search";
import {
  ShopCardCallButton,
  ShopCardMapsButton,
  ShopPlaceCard,
  shopCardActionClass,
  shopDirectMiles,
} from "./shop-place-card";

export interface ShopResultsListProps {
  search: ShopSearchRead;
  /**
   * Whether THIS search is the issue's live choice. Searches are immutable, so
   * picking from a newer one leaves the older row's `selected_place` standing —
   * without this flag a superseded pick would wear the same green "Selected"
   * badge as the real one and the rail would show two shops as current.
   */
  isLiveChoice: boolean;
  /**
   * Whether a pick made from THIS search would become the issue's choice. False
   * on a search older than the one holding the current choice: select writes
   * only into its own row, so such a pick would be superseded the moment it
   * lands — the card says so instead of offering a button that does nothing
   * visible.
   */
  canSelect: boolean;
  /**
   * `issue:update`. Separates "may not select at all" (nothing rendered — hide,
   * never disable) from "may select, but not from this superseded search".
   */
  canUpdate: boolean;
  activePlaceId: string | null;
  onActivate: (placeId: string) => void;
  onSelect: (place: ShopPlaceRead) => void;
  isSelecting: boolean;
  /** The owner a Call button attaches to the AI call it triggers. */
  callOwnerFor: (place: ShopPlaceRead) => TriggerCallOwner;
  /**
   * The issue's SAVED pin, when it has one — only used for the straight-line
   * distance shown on each card.
   */
  issueLatitude?: number | null;
  issueLongitude?: number | null;
}

/**
 * The result cards (Figma collapsed 3282:72947 / expanded 3282:72852) — the
 * shared {@link ShopPlaceCard} with this column's badges and, when expanded,
 * a footer of Call / Maps on the left and the quote action on the right.
 *
 * Expanding a card is what records a "view" — that trail is the audit story of
 * how the shop was chosen, so it is bound to a deliberate click and never to a
 * hover.
 */
export function ShopResultsList({
  search,
  isLiveChoice,
  canSelect,
  canUpdate,
  activePlaceId,
  onActivate,
  onSelect,
  isSelecting,
  callOwnerFor,
  issueLatitude,
  issueLongitude,
}: ShopResultsListProps) {
  const results = search.results ?? [];
  const selectedPlaceId = search.selected_place?.place_id ?? null;

  if (!results.length) {
    /* A search that finds nothing is a normal outcome, not a failure. */
    return (
      <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-label-tertiary">
        No shops matched “{search.query}” near this issue. Try different wording or a wider radius.
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {results.map((place, index) => {
        const placeId = place.place_id ?? null;
        const isActive = placeId != null && placeId === activePlaceId;
        const isSelected = placeId != null && placeId === selectedPlaceId;
        const viewed = isPlaceViewed(search, placeId);

        return (
          <ShopPlaceCard
            key={placeId ?? `${place.name}-${index}`}
            place={place}
            miles={shopDirectMiles({ latitude: issueLatitude, longitude: issueLongitude }, place)}
            expanded={isActive}
            /* A place without a place_id renders but cannot be opened or picked:
               the view / select endpoints need the id. */
            disabled={!placeId}
            onToggle={() => {
              if (placeId) onActivate(placeId);
            }}
            /* Figma result cards (3282:72947 / 72852) carry no coloured border:
               the pill alone marks the pick. */
            badge={
              isSelected ? (
                <OutlineStatusBadge
                  label={isLiveChoice ? "Selected" : "Previously selected"}
                  wide
                  className={cn(isLiveChoice ? "text-accent-green" : "text-label-tertiary")}
                />
              ) : viewed ? (
                <span className="inline-flex items-center gap-1 text-xs text-label-tertiary">
                  <IconEye className="size-3.5" aria-hidden="true" />
                  Viewed
                </span>
              ) : null
            }
            footer={
              <>
                <div className="flex items-start gap-1.5">
                  <ShopCardCallButton place={place} owner={callOwnerFor(place)} />
                  <ShopCardMapsButton mapsUrl={place.maps_url} />
                </div>

                {canSelect ? (
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(shopCardActionClass, "px-3 text-primary hover:text-primary")}
                    disabled={isSelecting || !placeId}
                    onClick={() => onSelect(place)}
                  >
                    {isSelecting ? <Spinner /> : null}
                    {/* Re-selecting is how a quote gets revised — there is no separate edit. */}
                    {isSelected ? "Update quote" : "Select shop"}
                  </Button>
                ) : canUpdate ? (
                  /* Searches are immutable and the choice is the newest one
                     carrying a pick, so nothing selected here could become
                     current. Say that rather than offering a button whose
                     success toast would be a lie. */
                  <span className="text-right text-xs text-label-tertiary">
                    A newer search holds the current choice — search again to pick from these.
                  </span>
                ) : null}
              </>
            }
          />
        );
      })}
    </ul>
  );
}
