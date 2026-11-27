import type { ExportQuery } from "@/shared/api/generated/models";

import type { DriversGroup } from "../model/qualification";

export type DriversExportQueryInput = {
  filters: ExportQuery["filters"] | undefined;
  /** The toolbar search, already debounced and trimmed (empty = none). */
  search?: string | null;
  /** The plain board's column sort (`sort` param); in qualification mode it is already in `qualification.sort`. */
  sortParam: string | null | undefined;
  /**
   * The qualification board's Show select and its sort — a ready order or a
   * column sort (`field:dir`, BAC-520); `null` on the plain board.
   */
  qualification: { group: DriversGroup; sort: string } | null;
};

/**
 * The `POST /exports/tables/drivers` query for the board on screen: the same
 * filters as the list. In qualification mode (`include=qualification`) the
 * Show group and the sort (attention / name / score, or a column's
 * `field:dir`) go as `params.group` / `params.sort` (guide 15 — the backend needs `compliance:read` for them); the
 * plain board sends its column sort and no params.
 */
export const buildDriversExportQuery = ({
  filters,
  search,
  sortParam,
  qualification,
}: DriversExportQueryInput): ExportQuery => ({
  filters: filters ?? null,
  search: search || null,
  sort: qualification ? null : (sortParam ?? null),
  ...(qualification ? { params: { group: qualification.group, sort: qualification.sort } } : {}),
});
