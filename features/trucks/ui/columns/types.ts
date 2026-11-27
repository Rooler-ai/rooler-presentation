import type { ReactNode } from "react";

import type { TruckRow } from "../../model/truck";

export interface TruckColumnActions {
  /** Detail-page URL for a truck — the Truck Number cell renders it as a link. */
  truckHref: (id: string) => string;
  onUpdateStatus: (id: string, apiStatus: string) => void;
  /** `useShowCompanyColumn()` — the Company column exists only under several companies. */
  showCompany: boolean;
  /** The inline action of a POOL row beside its number / name (the page's Assign). */
  renderPoolAction?: (row: TruckRow) => ReactNode;
}
