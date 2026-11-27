import { MAP_STATUS_CONFIG } from "@/shared/config/map-status";

import type { FleetVehicleStatus } from "./vehicle";

export interface FleetStatusConfig {
  label: string;
  /** Label colour of the card's outline status pill. */
  textClass: string;
  /** The status bar's count chip — status colour, white figure. */
  chipClass: string;
  /** The same colour as a CSS variable, for the map pin's dot (drawn on a canvas). */
  colorVar: string;
}

/**
 * Figma 5172:81740 — the card pill, the status bar and the pin dot read from
 * here. The word and its colour are the app-wide ones (`MAP_STATUS_CONFIG`);
 * the chip and the pin's colour variable are the map's own.
 */
export const FLEET_STATUS_CONFIG: Record<FleetVehicleStatus, FleetStatusConfig> = {
  available: {
    ...MAP_STATUS_CONFIG.available,
    chipClass: "bg-accent-green text-white",
    colorVar: "--accent-green",
  },
  home: {
    ...MAP_STATUS_CONFIG.home,
    chipClass: "bg-label-secondary text-white",
    colorVar: "--label-secondary",
  },
  shop: {
    ...MAP_STATUS_CONFIG.shop,
    chipClass: "bg-accent-red text-white",
    colorVar: "--accent-red",
  },
  in_transit: {
    ...MAP_STATUS_CONFIG.in_transit,
    chipClass: "bg-accent-orange text-white",
    colorVar: "--accent-orange",
  },
};

/** The status bar's tabs after All, in Figma's order (5204:90305). */
export const FLEET_STATUS_BAR: FleetVehicleStatus[] = ["available", "home", "shop", "in_transit"];
