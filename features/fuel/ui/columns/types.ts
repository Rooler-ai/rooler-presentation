import type { FuelStopRow } from "../../model/fuel";

export interface FuelColumnActions {
  onOpenStop?: (row: FuelStopRow) => void;
  /** Present only for roles with `fuel_stop:update` — adds the edit column. */
  onEditStop?: (row: FuelStopRow) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}
