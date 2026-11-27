"use client";

import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { searchSearchAll } from "@/shared/api/generated/search/search";
import type { CompanySummary } from "@/shared/api/generated/models";
import type { ScopeKey } from "@/shared/tenancy";

/** Entity types the palette renders from `GET /core/search`. */
export type GlobalSearchEntityType =
  | "load"
  | "driver"
  | "truck"
  | "trailer"
  | "broker"
  | "place"
  | "vendor"
  | "work_order"
  | "bill"
  | "transaction"
  | "claim"
  | "inspection"
  | "dispatcher";

export interface GlobalSearchItem {
  type: GlobalSearchEntityType;
  uuid: string;
  label: string;
  /**
   * The hit's company, for the company-owned / assignable types only: a block,
   * or `null` for a pool unit ("Unassigned"). `undefined` = an org-owned type
   * (broker, place, vendor, dispatcher) — no company to show.
   */
  company?: CompanySummary | null;
}

export interface GlobalSearchGroup {
  type: GlobalSearchEntityType;
  heading: string;
  items: GlobalSearchItem[];
}

const TYPE_META: Record<GlobalSearchEntityType, { heading: string; labelField: string }> = {
  load: { heading: "Loads", labelField: "load_number" },
  driver: { heading: "Drivers", labelField: "full_name" },
  truck: { heading: "Trucks", labelField: "truck_number" },
  trailer: { heading: "Trailers", labelField: "trailer_number" },
  broker: { heading: "Brokers", labelField: "name" },
  place: { heading: "Places", labelField: "full_address" },
  vendor: { heading: "Vendors", labelField: "name" },
  work_order: { heading: "Work orders", labelField: "work_order_number" },
  bill: { heading: "Bills", labelField: "reference_number" },
  transaction: { heading: "Transactions", labelField: "reference_number" },
  claim: { heading: "Claims", labelField: "claim_id" },
  inspection: { heading: "Inspections", labelField: "report_number" },
  dispatcher: { heading: "Dispatchers", labelField: "full_name" },
};

/** The hit types whose results carry `company` (null = in the pool) — the backend reply 2026-10-13. */
const COMPANY_TYPES: ReadonlySet<GlobalSearchEntityType> = new Set([
  "load",
  "driver",
  "truck",
  "trailer",
  "work_order",
  "bill",
  "transaction",
  "claim",
  "inspection",
]);

/** The types whose rows can sit in the organization's pool (no company). */
const POOL_TYPES: ReadonlySet<GlobalSearchEntityType> = new Set(["driver", "truck", "trailer"]);

/**
 * The hit's `company`, defensively: a `{uuid, name}` block; without one,
 * `null` ("Unassigned") only for a type that can be in the pool — any other
 * type is always company-owned, so a missing block is the backend omitting it
 * and no badge (`undefined`) beats a wrong "Unassigned".
 */
export const searchHitCompany = (
  type: GlobalSearchEntityType,
  hit: Record<string, unknown>,
): CompanySummary | null | undefined => {
  if (!COMPANY_TYPES.has(type)) return undefined;
  const company = hit.company;
  if (company && typeof company === "object") {
    const { uuid, name } = company as Record<string, unknown>;
    if (typeof uuid === "string") return { uuid, name: typeof name === "string" ? name : "" };
  }
  return POOL_TYPES.has(type) ? null : undefined;
};

const RESULTS_LIMIT = 20;

export interface UseGlobalSearchOptions {
  query: string;
  /** Types to render. The request is only type-scoped when there is exactly one. */
  types: readonly GlobalSearchEntityType[];
  /** Gate requests on the palette being open (and an organization in the URL). */
  enabled: boolean;
  /** The page's scope key — the cache segment; `null` outside `/[org]`. */
  scopeKey: ScopeKey | null;
}

export interface UseGlobalSearchResult {
  groups: GlobalSearchGroup[];
  isFetching: boolean;
}

/**
 * One request per keystroke: the backend fans out across types itself and
 * returns a single ranked page (results carry their own `type`, unreadable
 * types are silently excluded server-side). Multi-type scopes reuse the
 * all-types response and filter client-side.
 */
export const useGlobalSearch = ({
  query,
  types,
  enabled,
  scopeKey,
}: UseGlobalSearchOptions): UseGlobalSearchResult => {
  const q = query.trim();
  const searchEnabled = enabled && Boolean(scopeKey) && types.length > 0 && q.length > 0;
  const scopedType = types.length === 1 ? types[0] : undefined;

  const { data, isFetching } = useQuery({
    queryKey: ["global-search", scopeKey, scopedType ?? "all", q] as const,
    queryFn: () =>
      searchSearchAll(
        scopedType ? { type: scopedType, q, limit: RESULTS_LIMIT } : { q, limit: RESULTS_LIMIT },
      ),
    enabled: searchEnabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

  const groups = useMemo(() => {
    if (!searchEnabled) return [];
    const allowed = new Set(types);
    const byType = new Map<GlobalSearchEntityType, GlobalSearchGroup>();
    // Groups appear in rank order of their best hit.
    const ordered: GlobalSearchGroup[] = [];
    for (const result of data?.results ?? []) {
      const type = (result.type ?? scopedType) as GlobalSearchEntityType | undefined;
      if (!type || !(type in TYPE_META) || !allowed.has(type)) continue;
      const hit = result as unknown as Record<string, unknown>;
      const label = hit[TYPE_META[type].labelField];
      if (typeof label !== "string") continue;
      let group = byType.get(type);
      if (!group) {
        group = { type, heading: TYPE_META[type].heading, items: [] };
        byType.set(type, group);
        ordered.push(group);
      }
      group.items.push({ type, uuid: result.uuid, label, company: searchHitCompany(type, hit) });
    }
    return ordered;
  }, [searchEnabled, types, data, scopedType]);

  return { groups, isFetching: searchEnabled && isFetching };
};
