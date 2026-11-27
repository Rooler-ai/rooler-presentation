import type { FuelCardNetwork, FuelProduct } from "@/shared/api/generated/models";

/**
 * A transaction's `provider` and its card's `network` are the same enum on the
 * backend, so both fuel features read from this one dictionary.
 */
export const FUEL_CARD_NETWORK_LABELS: Record<FuelCardNetwork, string> = {
  efs: "EFS",
  fleetone: "Fleet One",
  quikq: "QuikQ",
  comdata: "Comdata",
  wex: "WEX",
  fleetcor: "Fleetcor",
  relay_fuel: "Relay",
  tcheck: "T-Check",
  other: "Other",
};

export const FUEL_CARD_NETWORK_VALUES = Object.keys(FUEL_CARD_NETWORK_LABELS) as FuelCardNetwork[];

export const FUEL_PRODUCT_LABELS: Record<FuelProduct, string> = {
  ulsd: "Diesel (ULSD)",
  def: "DEF",
  reefer: "Reefer",
  gasoline: "Gasoline",
  oil: "Oil",
  scale: "Scale",
  cash_advance: "Cash advance",
  other: "Other",
};

export const FUEL_PRODUCT_VALUES = Object.keys(FUEL_PRODUCT_LABELS) as FuelProduct[];
