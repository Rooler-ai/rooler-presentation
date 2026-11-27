/**
 * Fuel feature constants — chain options, default column order, sort field maps.
 */

export const CHAIN_OPTIONS = [
  { value: "loves", label: "Love's" },
  { value: "pilot", label: "Pilot" },
  { value: "ta", label: "TA" },
  { value: "flying_j", label: "Flying J" },
  { value: "speedway", label: "Speedway" },
  { value: "kwik_trip", label: "Kwik Trip" },
] as const;

export const DEFAULT_COLUMN_ORDER = [
  "stationName",
  "chain",
  "city",
  "state",
  "streetAddress",
  "zip",
  "currentPrice",
  "priceUpdatedAt",
] as const;

/** Map API sort field → table column id */
export const SORT_FIELD_TO_COLUMN: Record<string, string> = {
  station_name: "stationName",
  city: "city",
  state: "state",
  price: "currentPrice",
  price_updated_at: "priceUpdatedAt",
};

/** Map table column id → API sort field */
export const COLUMN_TO_SORT_FIELD: Record<string, string> = {
  stationName: "station_name",
  city: "city",
  state: "state",
  currentPrice: "price",
  priceUpdatedAt: "price_updated_at",
};

export const PAGE_SIZE = 50;
