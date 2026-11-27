/**
 * Pure helpers for the Fleet Issues repair-shop search. No React, no requests —
 * this file is where the backend's rules about shop searches are written down
 * once so the UI does not have to re-derive them from error strings.
 *
 * The rail's "Calls made" tab reads the voice-calls list (see
 * `hooks/use-issue-calls.ts`); shop views are still recorded on the search but
 * only surface as the "Viewed" eye badge in the shops column.
 */
import { formatMoney } from "@/shared/lib/format";
import { normalizeError } from "@/shared/lib/errors";

import type { ShopPlaceRead, ShopSearchRead } from "../model/shop-types";

/**
 * The backend answers 400 "GOOGLE_MAPS_API_KEY not configured" when the
 * deployment has no Places key. That is an environment fault, not something the
 * operator typed wrong — it must never be shown against the search input.
 */
export const SHOP_SEARCH_UNAVAILABLE_MESSAGE =
  "Shop search is unavailable right now. Ask an admin to check the Google Maps configuration.";

/**
 * Searching is anchored on the issue's latitude/longitude, so the backend 400s
 * ("Issue has no location set …") until a pin exists. The UI disables the
 * search affordance and shows this instead of letting the request fail.
 */
export const SHOP_SEARCH_NEEDS_LOCATION_MESSAGE =
  "Set the issue location before searching — shops are found around that pin.";

/**
 * The map follows the draft pin while the page is in Edit mode, but the search
 * endpoint reads the SAVED coordinates off the issue row — it has never seen
 * the draft. Searching a pin the operator has moved but not committed would
 * silently return shops around the old spot, so the affordance is disabled with
 * this reason until Save has landed.
 */
export const SHOP_SEARCH_PIN_UNSAVED_MESSAGE =
  "Save the location first — shop search runs against the saved pin.";

/** Message + status of any thrown error, normalized through the shared seam. */
const readError = (error: unknown): { status?: number; message: string } => {
  const normalized = normalizeError(error);
  const status = (normalized as { statusCode?: number }).statusCode;
  return { status, message: normalized.message ?? "" };
};

/**
 * True for the missing-Google-key 400. Callers surface
 * {@link SHOP_SEARCH_UNAVAILABLE_MESSAGE} for this — never the raw message, and
 * never as a field error.
 */
export function isShopSearchUnavailableError(error: unknown): boolean {
  const { status, message } = readError(error);
  return status === 400 && /GOOGLE_MAPS_API_KEY/i.test(message);
}

/**
 * True for the "issue has no location set" 400. Distinct from
 * {@link isShopSearchUnavailableError}: this one the operator can fix, by
 * dropping a pin on the issue.
 */
export function isMissingIssueLocationError(error: unknown): boolean {
  const { status, message } = readError(error);
  return status === 400 && /has no location set|latitude\/longitude/i.test(message);
}

const createdAt = (search: ShopSearchRead): number => {
  const parsed = Date.parse(search.created_at);
  // An unparseable timestamp sorts last rather than poisoning the comparison.
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
};

/**
 * Newest first — the order the history list and the API both use. Exported so
 * the query's `select` and {@link latestSelectedShopSearch} agree on "newest"
 * even if a response ever comes back unordered.
 */
export function sortShopSearchesNewestFirst(searches: readonly ShopSearchRead[]): ShopSearchRead[] {
  return [...searches].sort((a, b) => createdAt(b) - createdAt(a));
}

/**
 * The shop chosen for this issue = the most recent search carrying a
 * `selected_place`.
 *
 * Selecting replaces the selection only WITHIN its own search. A dispatcher who
 * searches again and picks from the new results leaves the old search's
 * selection standing, so several rows can carry one at once and recency is the
 * only thing that separates the live choice from the superseded ones.
 */
export function latestSelectedShopSearch(
  searches: ShopSearchRead[] | undefined,
): ShopSearchRead | null {
  if (!searches?.length) return null;
  return sortShopSearchesNewestFirst(searches).find((search) => search.selected_place) ?? null;
}

/** Has this place already been opened from this search? (`viewed_place_ids`.) */
export function isPlaceViewed(search: ShopSearchRead, placeId: string | null | undefined): boolean {
  if (!placeId) return false;
  return (search.viewed_place_ids ?? []).includes(placeId);
}

/**
 * "450.00" → "$450.00". Display only — the quote is a 2-dp decimal string typed
 * by a human after phoning the shop (Google Places carries no pricing), so it is
 * never run through arithmetic on the way to the API.
 */
export function formatShopQuotedPrice(value: string | null | undefined): string {
  if (value === null || value === undefined || value.trim() === "") return "—";
  if (!Number.isFinite(Number(value))) return "—";
  return formatMoney(value);
}

/**
 * One shop the issue's history has touched, with the search it came from —
 * what the rail's activity block renders one card per.
 */
export interface ShopActivityEntry {
  place: ShopPlaceRead;
  search: ShopSearchRead;
  /** True only for the issue's CURRENT choice (see {@link latestSelectedShopSearch}). */
  isLiveChoice: boolean;
}

/** First occurrence of each `place_id` wins; places without an id are kept as-is. */
function dedupeByPlaceId(entries: ShopActivityEntry[]): ShopActivityEntry[] {
  const seen = new Set<string>();
  return entries.filter(({ place }) => {
    const id = place.place_id;
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * Every shop ever selected on this issue, newest first, one card per place —
 * the live choice first (it sits on the newest selecting search), then the
 * superseded picks.
 */
export function selectedShopEntries(searches: ShopSearchRead[] | undefined): ShopActivityEntry[] {
  if (!searches?.length) return [];
  const liveUuid = latestSelectedShopSearch(searches)?.uuid;
  return dedupeByPlaceId(
    sortShopSearchesNewestFirst(searches).flatMap((search) =>
      search.selected_place
        ? [{ place: search.selected_place, search, isLiveChoice: search.uuid === liveUuid }]
        : [],
    ),
  );
}

/**
 * Every shop this issue's hunt has ever surfaced — each place of EVERY
 * search's `results` plus its `selected_place` — keyed by `place_id`. Newest
 * search first, so the first insert (freshest Google data) wins.
 *
 * Names the "Calls made" cards: the trigger stores the dialled shop's
 * `place_id` in the call's `metadata`, which the list echoes back.
 */
export function issueShopBook(searches: ShopSearchRead[] | undefined): Map<string, ShopPlaceRead> {
  const book = new Map<string, ShopPlaceRead>();
  if (!searches?.length) return book;
  for (const search of sortShopSearchesNewestFirst(searches)) {
    const places = [...(search.results ?? []), search.selected_place].filter(
      (place): place is ShopPlaceRead => Boolean(place),
    );
    for (const place of places) {
      if (place.place_id && !book.has(place.place_id)) book.set(place.place_id, place);
    }
  }
  return book;
}
