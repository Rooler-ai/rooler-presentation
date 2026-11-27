/**
 * Where an analytics row leads. The analytics endpoints key their rows by
 * name and number, never by uuid (`driver_name`, `truck_number`,
 * `customer_name`…), so a row cannot open a detail page outright — it opens
 * the entity's list narrowed to it through the list's own `?filters=`
 * (`useUrlFilterRules`), the same JSON the filter panel writes. Pure helpers
 * here; the hooks gate each link on the list's `query-config` so a clause the
 * backend would drop never ships as a link that lands on an unfiltered list.
 */
import { addDays } from "date-fns";

import { parseIsoDate, toIsoDate } from "@/shared/lib/format";
// Straight from the slice's model rather than its barrel — the barrel exports
// the panel's JSX, out of reach of the node-environment test runner.
import { rulesToFiltersParam } from "@/shared/ui/query-filters/model/serialize";
import type { FilterRule } from "@/shared/ui/query-filters/model/types";

/** A filter clause without the panel's row id. */
export type DrillDownRule = Omit<FilterRule, "id">;

/** The list page's `filters` query parameter — every list reads the default key. */
const FILTERS_PARAM = "filters";

/**
 * `path` narrowed by `rules`: `/fleet/trucks?filters=%7B…%7D`. App-relative,
 * for `EntityLink` / `ScopedLink` to scope to the organization. `path` may
 * carry its own query (`/loads?tab=all`); the filters are appended to it.
 */
export function filteredListHref(path: string, rules: readonly DrillDownRule[]): string {
  const json = rulesToFiltersParam(rules.map((rule, index) => ({ ...rule, id: `d${index}` })));
  if (!json) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${FILTERS_PARAM}=${encodeURIComponent(json)}`;
}

/* ------------------------------- loads ---------------------------------- */

const LOADS_PATH = "/loads";

/**
 * The Load-management tabs that pin exactly one `effective_status` — the
 * funnel's own status names where they have a tab. The others
 * (`assigned`, `cancelled`) go through the filters parameter instead.
 */
const LOADS_TAB_BY_STATUS: Record<string, string> = {
  unassigned: "unassigned",
  dispatched: "dispatched",
  enroute: "enroute",
  completed: "completed",
};

/** The loads list showing one status of the funnel; `null` for a status it can't show. */
export function loadsByStatusHref(status: string): string | null {
  const tab = LOADS_TAB_BY_STATUS[status];
  if (tab) return `${LOADS_PATH}?tab=${tab}`;
  if (status === "assigned" || status === "cancelled") {
    return filteredListHref(LOADS_PATH, [{ field: "effective_status", op: "$eq", value: status }]);
  }
  return null;
}

/* ------------------------------ receivables ------------------------------ */

export const AR_AGING_REPORT_HREF = "/accounting/accounts-receivable?tab=aging";
const AR_INVOICES_PATH = "/accounting/accounts-receivable?tab=invoices";

/** The invoice-aging buckets, as the days a due date lies past today: [from, to). */
const AGING_DAYS: Record<string, { from: number; to: number | null }> = {
  current: { from: 0, to: null },
  "1-30": { from: 1, to: 30 },
  "31-60": { from: 31, to: 60 },
  "61-90": { from: 61, to: 90 },
  "90+": { from: 91, to: null },
};

/**
 * The AR invoices list narrowed to one aging bucket by due date. `current`
 * is everything due today or later; a closed bucket of `from`–`to` days past
 * due is the due dates between `today - to` and `today - from` inclusive.
 */
export function arInvoicesByAgingHref(bucketKey: string, today: string = toIsoDate(new Date())) {
  const bucket = AGING_DAYS[bucketKey];
  const base = parseIsoDate(today);
  if (!bucket || !base) return null;
  if (bucket.from === 0) {
    return filteredListHref(AR_INVOICES_PATH, [{ field: "due_date", op: "$gte", value: today }]);
  }
  const rules: DrillDownRule[] = [
    { field: "due_date", op: "$lte", value: toIsoDate(addDays(base, -bucket.from)) },
  ];
  if (bucket.to !== null) {
    rules.push({ field: "due_date", op: "$gte", value: toIsoDate(addDays(base, -bucket.to)) });
  }
  return filteredListHref(AR_INVOICES_PATH, rules);
}
