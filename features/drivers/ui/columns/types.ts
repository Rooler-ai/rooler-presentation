import type { ReactNode } from "react";

import type { DriverRow } from "../../model/driver";

export interface DriverColumnActions {
  /** `driver:update` — the inline status select is read-only without it. */
  canUpdate: boolean;
  /** The driver's / truck's / trailer's page (`useEntityDetailUrlOpeners`, `?from=` included). */
  driverHref: (driverId: string) => string;
  truckHref: (truckId: string) => string;
  trailerHref: (trailerId: string) => string;
  /**
   * Header glyphs before the label. The design-refresh header is the drag dots
   * plus a plain label (Figma 1153:76138), matching Fuel > Transactions.
   */
  showHeaderIcons?: boolean;
  /** `useShowCompanyColumn()` — the Company column exists only under several companies. */
  showCompany?: boolean;
  /** The inline action of a POOL row beside its number / name (the page's Assign). */
  renderPoolAction?: (row: DriverRow) => ReactNode;
  /**
   * The list was read with `include=qualification` (the user has
   * `compliance:read`): Type, Can drive, the four qualification statuses with
   * their dates and the safety score join the board, replacing the plain CDL /
   * medical-card expiry columns.
   */
  qualification?: boolean;
}
