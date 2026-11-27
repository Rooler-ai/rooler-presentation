import type { ExportQuery } from "@/shared/api/generated/models";
import { hasMeaningfulExportFilters } from "./has-meaningful-export-filters";

/**
 * Whether a board `query` narrows the export — filters, a search term or list
 * params that are actually set. Sort alone does not: it orders the same rows.
 * `filters` may be the JSON string the list endpoint takes; a string that is
 * not an object (or an empty one) counts as no filter.
 */
export const hasMeaningfulExportQuery = (query: ExportQuery | null | undefined): boolean => {
  if (!query) return false;
  if (query.search && query.search.trim() !== "") return true;
  if (hasMeaningfulExportFilters(query.params ?? null)) return true;

  const { filters } = query;
  if (filters == null) return false;
  if (typeof filters === "string") {
    try {
      const parsed: unknown = JSON.parse(filters);
      return (
        typeof parsed === "object" && parsed !== null && Object.keys(parsed as object).length > 0
      );
    } catch {
      return false;
    }
  }
  return hasMeaningfulExportFilters(filters);
};
