import type { ReactNode } from "react";

import type { TrailerRow } from "../../model/trailer";

export interface TrailerColumnActions {
  /** The trailer's detail-page URL, `?from=` included. */
  trailerHref: (id: string) => string;
  /** The assigned truck's detail-page URL, `?from=` included. */
  truckHref: (id: string) => string;
  onUpdateStatus: (id: string, apiStatus: string) => void;
  /** `useShowCompanyColumn()` — the Company column exists only under several companies. */
  showCompany: boolean;
  /** The inline action of a POOL row beside its number / name (the page's Assign). */
  renderPoolAction?: (row: TrailerRow) => ReactNode;
}
