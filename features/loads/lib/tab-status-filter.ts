// Straight from the slice's model rather than its barrel: the barrel also
// exports the filter panel's components, and pulling JSX into this module would
// put it out of reach of the node-environment test runner.
import { supportsFilter } from "@/shared/ui/query-filters/model/field";
import type { QueryConfig } from "@/shared/ui/query-filters/model/types";

/**
 * Canonical board status the Load-management tabs pin — trip-derived, unlike
 * the raw `status` column (see `LOADS_FILTER_FIELDS`).
 */
export const LOAD_TAB_FILTER_FIELD = "effective_status";

/**
 * The `filters` fragment for a tab's status, or `undefined` for a tab that
 * pins none (All).
 *
 * The clause is only sent when `query-config` advertises the field — that set
 * is runtime-only, and a fragment the backend drops would quietly return every
 * load under one status tab.
 *
 * Operators are the querykit `$`-prefixed names (`$eq`, not `eq`): a bare name
 * matches nothing in `query-config`, which silently disables the tab rather
 * than erroring — exactly the failure this function is factored out to test.
 */
export function buildLoadTabFilter(
  status: string | null | undefined,
  config: QueryConfig | undefined,
): string | undefined {
  if (!status) return undefined;
  if (!supportsFilter(config, LOAD_TAB_FILTER_FIELD, "$eq")) return undefined;
  return JSON.stringify({ [LOAD_TAB_FILTER_FIELD]: { $eq: status } });
}

/** One-clause tab filter over an arbitrary field (Unpaid / My loads, QF-8). */
export interface LoadTabFieldFilter {
  field: string;
  /** Querykit `$`-prefixed operator (`$eq`, `$ne`, …). */
  op: string;
  value: unknown;
}

/**
 * The `filters` fragment for a field-pinning tab, `undefined` when the tab
 * pins none. Gated on `query-config` for the same reason as
 * {@link buildLoadTabFilter}: a fragment the backend drops would quietly show
 * every load under the tab.
 */
export function buildLoadFieldFilter(
  filter: LoadTabFieldFilter | null | undefined,
  config: QueryConfig | undefined,
): string | undefined {
  if (!filter) return undefined;
  if (!supportsFilter(config, filter.field, filter.op)) return undefined;
  return JSON.stringify({ [filter.field]: { [filter.op]: filter.value } });
}
