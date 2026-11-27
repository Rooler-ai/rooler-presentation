import type { BinderCards } from "@/shared/api/generated/models";

import { isBinderListFilter, type BinderListFilter } from "../model/binder";

/** The Binders list's filter param on Fleet › Trucks (`?tab=binders&binder_status=gap`). */
export const BINDER_STATUS_PARAM = "binder_status";

/** The search box's limit — the backend rejects a longer `search`. */
export const BINDER_SEARCH_MAX_LENGTH = 100;

/** `?binder_status=` → the filter; anything unknown or absent reads as `all`. */
export const parseBinderListFilter = (value: string | null | undefined): BinderListFilter =>
  isBinderListFilter(value) ? value : "all";

/** The number on one count card (a card the server left out counts as 0). */
export const binderCardCount = (cards: BinderCards | undefined, filter: BinderListFilter): number =>
  cards?.[filter] ?? 0;

/**
 * The count's colour: Gaps red and Expiring amber only when there is
 * something to do, Complete green once any truck is complete. `null` = the
 * plain label colour.
 */
export const binderCardCountClass = (filter: BinderListFilter, count: number): string | null => {
  if (count <= 0) return null;
  switch (filter) {
    case "gap":
      return "text-accent-red";
    case "expiring":
      return "text-accent-orange";
    case "complete":
      return "text-accent-green";
    default:
      return null;
  }
};

/**
 * A truck page href with its detail tab set — keeps whatever the href already
 * carries (`?from=` for the back arrow). `#` (no company yet) stays `#`.
 */
export function withTruckDetailTab(href: string, tabParam: string, tab: string): string {
  if (href === "#") return href;
  const hashIndex = href.indexOf("#");
  const hash = hashIndex === -1 ? "" : href.slice(hashIndex);
  const withoutHash = hashIndex === -1 ? href : href.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf("?");
  const path = queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
  const params = new URLSearchParams(queryIndex === -1 ? "" : withoutHash.slice(queryIndex + 1));
  params.set(tabParam, tab);
  return `${path}?${params.toString()}${hash}`;
}
