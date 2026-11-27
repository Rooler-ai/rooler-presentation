import { useMemo } from "react";

import { useSafetySummary } from "@/entities/safety";

import type { NavItemBadge } from "./nav-types";

/** A badge is drawn only for a positive count — null (not visible to the caller) and 0 hide it. */
const positive = (value: number | null | undefined): number | undefined =>
  typeof value === "number" && value > 0 ? value : undefined;

/**
 * The Safety summary counts as sidebar badges, keyed by the item's app-relative
 * url (`/safety/<section>` — the registry's urls carry no organization; the
 * sidebar's `ScopedLink` adds it). `useSafetySummary` only runs with
 * `inspection:read`; without it (or on a 403) there are simply no badges.
 * The backend nulls `compliance_blocking` / `claims_open` for a caller who
 * can't see them, so each badge stays permission-gated. The summary is read
 * under the current selection, so the counts span the selected companies.
 */
export function useSafetyNavBadges() {
  const { data: summary } = useSafetySummary();

  return useMemo(() => {
    const badges = new Map<string, NavItemBadge>();
    if (!summary) return badges;

    const entries: Array<[string, number | undefined]> = [
      ["compliance", positive(summary.compliance_blocking)],
      ["inspection", positive(summary.inspections_attention)],
      ["disputes", positive(summary.disputes_open)],
      ["claims", positive(summary.claims_open)],
    ];
    for (const [path, count] of entries) {
      if (count !== undefined) badges.set(`/safety/${path}`, { count });
    }
    return badges;
  }, [summary]);
}
