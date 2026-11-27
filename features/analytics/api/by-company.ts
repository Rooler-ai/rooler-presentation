import type { CompanySummary } from "@/shared/api/generated/models";

import type { ByCompany } from "../model/types";

/**
 * A wire `by_company[]` → `ByCompany`: `figures` comes from `map(entry)` —
 * the aggregate's own mapper on the entry's `summary`, so the null rules
 * match the aggregate's. `null` / absent stays `null` (one company selected,
 * or a backend without the field); an empty list is `null` too — nothing to split.
 */
export function mapByCompany<Entry extends { company: CompanySummary }, Figures>(
  entries: readonly Entry[] | null | undefined,
  map: (entry: Entry) => Figures,
): ByCompany<Figures> {
  if (!entries?.length) return null;
  return entries.map((entry) => ({
    company: { uuid: entry.company.uuid, name: entry.company.name },
    figures: map(entry),
  }));
}
