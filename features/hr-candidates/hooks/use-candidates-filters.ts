"use client";

import { useCallback, useMemo } from "react";

import { usePipelineSourcesQuery } from "@/entities/hr-pipeline";
import { useDebouncedValue } from "@/shared/hooks";
import { useUrlParam } from "@/shared/hooks/use-url-param";
import {
  rulesToFiltersParam,
  supportsFilter,
  useQueryConfig,
  type FilterRule,
  type QueryConfig,
} from "@/shared/ui/query-filters";

import { hrCandidatesApi } from "../api/requests";

/** The querykit fields the toolbar dropdowns filter on — the list, its board and its summary all take them. */
export const RECRUITER_FILTER_FIELD = "assigned_recruiter.uuid";
export const SOURCE_FILTER_FIELD = "source.uuid";

/** `?recruiter=unassigned` — candidates with no recruiter (`$isnull`). */
export const UNASSIGNED_RECRUITER = "unassigned";

/** A source option — one per distinct name; `uuids` are every source row of that name. */
export interface CandidateSourceOption {
  /** The first uuid of the group — what `?source=` carries. */
  value: string;
  label: string;
  uuids: string[];
}

/**
 * Sources grouped by name. The pipeline sources can hold duplicate rows per
 * org (BAC-459), so a name shows once and filters on every uuid it covers.
 */
export function groupSourcesByName(
  sources: readonly { uuid: string; name: string }[],
): CandidateSourceOption[] {
  const byName = new Map<string, CandidateSourceOption>();
  for (const source of sources) {
    const key = source.name.trim().toLowerCase();
    const existing = byName.get(key);
    if (existing) existing.uuids.push(source.uuid);
    else byName.set(key, { value: source.uuid, label: source.name.trim(), uuids: [source.uuid] });
  }
  return [...byName.values()].sort((a, b) => a.label.localeCompare(b.label));
}

export interface CandidatesFilterInput {
  /** A recruiter's user uuid, `UNASSIGNED_RECRUITER`, or null for all. */
  recruiter: string | null;
  /** Every source uuid of the picked name; empty for all. */
  sourceUuids: readonly string[];
}

/**
 * The list's `filters` JSON for the toolbar dropdowns — pure, so it is
 * unit-tested. A rule the endpoint's query-config does not accept is dropped
 * rather than sent (the toolbar disables that dropdown).
 */
export function buildCandidatesFilters(
  { recruiter, sourceUuids }: CandidatesFilterInput,
  config: QueryConfig | undefined,
): string | undefined {
  const rules: FilterRule[] = [];

  if (recruiter === UNASSIGNED_RECRUITER) {
    if (supportsFilter(config, RECRUITER_FILTER_FIELD, "$isnull")) {
      rules.push({ id: "recruiter", field: RECRUITER_FILTER_FIELD, op: "$isnull", value: "" });
    }
  } else if (recruiter && supportsFilter(config, RECRUITER_FILTER_FIELD, "$eq")) {
    rules.push({ id: "recruiter", field: RECRUITER_FILTER_FIELD, op: "$eq", value: recruiter });
  }

  if (sourceUuids.length > 0) {
    if (supportsFilter(config, SOURCE_FILTER_FIELD, "$in")) {
      rules.push({ id: "source", field: SOURCE_FILTER_FIELD, op: "$in", value: [...sourceUuids] });
    } else if (sourceUuids.length === 1 && supportsFilter(config, SOURCE_FILTER_FIELD, "$eq")) {
      rules.push({
        id: "source",
        field: SOURCE_FILTER_FIELD,
        op: "$eq",
        value: sourceUuids[0] ?? "",
      });
    }
  }

  return rulesToFiltersParam(rules, config);
}

/**
 * The Candidates board's toolbar state — search, recruiter and source — kept
 * in the URL (`?q=`, `?recruiter=`, `?source=`) so it survives a refresh and a
 * shared link. Returns the list params (`search` debounced 300ms, `filters`
 * JSON) plus what the toolbar needs to draw its controls.
 */
export function useCandidatesFilters() {
  const [q, setQ] = useUrlParam("q", { method: "replace", native: true });
  const [recruiter, setRecruiter] = useUrlParam("recruiter", { method: "replace", native: true });
  const [source, setSource] = useUrlParam("source", { method: "replace", native: true });

  const { data: queryConfig } = useQueryConfig("hr-candidates", hrCandidatesApi.queryConfig);
  const { data: sourcesData, isLoading: isSourcesLoading } = usePipelineSourcesQuery();

  const sourceOptions = useMemo(() => groupSourcesByName(sourcesData ?? []), [sourcesData]);
  const sourceUuids = useMemo(() => {
    if (!source) return [];
    return sourceOptions.find((o) => o.uuids.includes(source))?.uuids ?? [source];
  }, [source, sourceOptions]);

  const searchInput = q ?? "";
  const search = useDebouncedValue(searchInput.trim(), 300);
  const setSearchInput = useCallback((value: string) => setQ(value ? value : null), [setQ]);

  const filters = useMemo(
    () => buildCandidatesFilters({ recruiter, sourceUuids }, queryConfig),
    [recruiter, sourceUuids, queryConfig],
  );

  const canFilterRecruiter = supportsFilter(queryConfig, RECRUITER_FILTER_FIELD, "$eq");
  const canFilterUnassigned = supportsFilter(queryConfig, RECRUITER_FILTER_FIELD, "$isnull");
  const canFilterSource =
    supportsFilter(queryConfig, SOURCE_FILTER_FIELD, "$in") ||
    supportsFilter(queryConfig, SOURCE_FILTER_FIELD, "$eq");

  return {
    search,
    filters,
    isFiltered: Boolean(search) || Boolean(filters),
    searchInput,
    setSearchInput,
    recruiter,
    setRecruiter,
    source,
    setSource,
    sourceOptions,
    isSourcesLoading,
    /** False while the query-config loads, or when the backend doesn't list the field. */
    canFilterRecruiter,
    canFilterUnassigned,
    canFilterSource,
  };
}

export type CandidatesFiltersState = ReturnType<typeof useCandidatesFilters>;
