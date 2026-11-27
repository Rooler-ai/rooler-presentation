import type { MapStatus } from "@/shared/api/generated/models";

/**
 * The fleet map's four badges (`MapStatus`, derived on the backend, never
 * stored): the word and its colour. One place, so a truck reads the same on
 * the map, its card and any list that shows the badge (Fuel Economy).
 * Figma 5172:81740.
 */
export const MAP_STATUS_CONFIG: Record<MapStatus, { label: string; textClass: string }> = {
  available: { label: "Available", textClass: "text-accent-green" },
  home: { label: "Home", textClass: "text-label-secondary" },
  shop: { label: "Shop", textClass: "text-accent-red" },
  in_transit: { label: "In transit", textClass: "text-accent-orange" },
};

/** The badges in the map's own order. */
export const MAP_STATUSES: readonly MapStatus[] = ["available", "home", "shop", "in_transit"];
