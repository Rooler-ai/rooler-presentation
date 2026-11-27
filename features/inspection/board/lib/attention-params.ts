import type {
  AppSafetyInspectionsSchemasRecordsAttentionItem as AttentionItem,
  AttentionPage,
  AttentionPageMeta,
} from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";

import type { AttentionKind } from "./attention";

/**
 * The "Needs attention" queue's request (BAC-508): `GET /safety/inspections/attention`
 * with the list envelope — `search`, querykit `filters`, `page`, `limit` →
 * `{items, meta}` (`meta.counts_by_kind` and `meta.overdue` are over the same
 * narrowing except the `kind` filter). The parameter-less call still answers
 * the bare array for the frontend on `main`; this board always sends `page`.
 */

/** Cards per page (the API clamps at 200). */
export const ATTENTION_PAGE_SIZE = 50;

/** The URL: `?kind=` (one kind or none), `?overdue=1`, `?attention_filters=` (the panel's rules). */
export const ATTENTION_KIND_PARAM = "kind";
export const ATTENTION_OVERDUE_PARAM = "overdue";
export const ATTENTION_FILTERS_PARAM = "attention_filters";

/** The kind chips, in the strip's order; "all" is no `kind` filter. */
export type AttentionKindFilter = "all" | AttentionKind;

export const ATTENTION_KIND_CHIPS: ReadonlyArray<{ value: AttentionKind; label: string }> = [
  { value: "driver_unknown", label: "Needs a person" },
  { value: "fmcsa_only_with_violations", label: "Only on FMCSA" },
  { value: "not_ours", label: "Not our truck" },
  { value: "certify_due", label: "Fix and sign" },
  { value: "pay_decision", label: "Pay decision" },
  { value: "bonus_conflict", label: "Bonus conflict" },
];

export const isAttentionKind = (value: string | null | undefined): value is AttentionKind =>
  ATTENTION_KIND_CHIPS.some((chip) => chip.value === value);

/** `?kind=` → the active chip; anything unknown is "all". */
export const kindFilterFromParam = (value: string | null | undefined): AttentionKindFilter =>
  isAttentionKind(value) ? value : "all";

/** `?overdue=1` (or `true`) → on. */
export const overdueFromParam = (value: string | null | undefined): boolean =>
  value === "1" || value === "true";

/** The request params shared by the queue's pages (`page` and `limit` are added per page). */
export interface AttentionListParams {
  search?: string;
  filters?: string;
}

/**
 * The toolbar's state → the request: the kind chip and the Overdue toggle are
 * querykit filters merged over the panel's own rules (`kind` / `overdue` win,
 * as the chip is what's on screen).
 */
export const buildAttentionParams = ({
  search,
  kind,
  overdue,
  filters,
}: {
  search: string;
  kind: AttentionKindFilter;
  overdue: boolean;
  filters: string | undefined;
}): AttentionListParams => {
  const params: AttentionListParams = {};
  const term = search.trim();
  if (term) params.search = term;
  const chips: Record<string, unknown> = {};
  if (kind !== "all") chips.kind = { $eq: kind };
  if (overdue) chips.overdue = { $eq: true };
  const merged = mergeFiltersJson(
    filters,
    Object.keys(chips).length ? JSON.stringify(chips) : undefined,
  );
  if (merged) params.filters = merged;
  return params;
};

/** `meta.counts_by_kind[kind]` — a kind with no cards is left out of the map (read as 0). */
export const kindCount = (
  meta: Pick<AttentionPageMeta, "counts_by_kind"> | undefined,
  kind: AttentionKind,
): number | undefined => {
  if (!meta) return undefined;
  return meta.counts_by_kind?.[kind] ?? 0;
};

/** Every kind's cards under the current narrowing — the "All" chip's number. */
export const allKindsCount = (
  meta: Pick<AttentionPageMeta, "counts_by_kind"> | undefined,
): number | undefined => {
  if (!meta) return undefined;
  return Object.values(meta.counts_by_kind ?? {}).reduce((sum, n) => sum + (n ?? 0), 0);
};

/**
 * The endpoint answers the bare array to a parameter-less call (and would to a
 * proxy that drops the query); read both shapes as one page, so a stray array
 * renders instead of crashing.
 */
export const asAttentionPage = (
  result: AttentionPage | AttentionItem[],
  limit: number = ATTENTION_PAGE_SIZE,
): AttentionPage => {
  if (!Array.isArray(result)) return result;
  return {
    items: result,
    meta: {
      total: result.length,
      page: 1,
      limit,
      total_pages: 1,
      has_next: false,
      has_prev: false,
    },
  };
};

/** Is the queue narrowed by anything the person can clear? */
export const isAttentionNarrowed = ({
  search,
  kind,
  overdue,
  ruleCount,
}: {
  search: string;
  kind: AttentionKindFilter;
  overdue: boolean;
  ruleCount: number;
}): boolean => Boolean(search.trim()) || kind !== "all" || overdue || ruleCount > 0;
