/**
 * Pure parts of the company-aware `EntitySelect`: the `company` source's rows
 * (the auth-me companies, no request) and the company line other sources'
 * rows carry under a multi-company selection. No React, no API client — the
 * source and the component call these, the tests import them alone.
 */
import type { CompanySummary } from "@/shared/api/generated/models";

import type { EntityOption } from "./entity-option";

/** What a pool unit (truck / trailer / driver with `company: null`) is called in a picker row. */
export const UNASSIGNED_POOL_LABEL = "Unassigned pool";

/** A company row of the auth-me context, as the `company` source reads it. */
export type CompanyOptionRow = {
  readonly uuid: string;
  readonly name?: string | null;
  readonly mc_number?: string | null;
  readonly dot_number?: string | null;
};

/** The `company` source's narrowing params — uuids compare case-insensitively. */
export interface CompanyOptionFilter {
  /** Keep only these companies (e.g. the current selection, `useSelectedCompanyUuids()`). */
  only?: readonly string[] | null;
  /** Drop these companies (e.g. the asset's current company on Transfer). */
  exclude?: readonly string[] | null;
}

const lowerSet = (ids: readonly string[] | null | undefined): Set<string> | null =>
  ids ? new Set(ids.map((id) => id.toLowerCase())) : null;

/** A company row as a picker option: the value is the bare company uuid, never a scope key. */
export const companyToOption = (company: CompanyOptionRow): EntityOption => ({
  value: company.uuid,
  label: company.name?.trim() || company.uuid,
});

/**
 * The `company` source's options: the accessible companies (auth-me order),
 * narrowed by `only` / `exclude` and by the typed term (name, MC or DOT
 * number). `undefined` rows — the auth-me cache not filled yet — is an empty
 * list, never a throw: the picker re-keys when the cache arrives.
 */
export const companyOptions = (
  rows: readonly CompanyOptionRow[] | undefined,
  search: string | undefined,
  filter: CompanyOptionFilter = {},
): EntityOption[] => {
  if (!rows) return [];
  const only = lowerSet(filter.only);
  const exclude = lowerSet(filter.exclude);
  const term = (search ?? "").trim().toLowerCase();
  return rows
    .filter((row) => {
      const id = row.uuid.toLowerCase();
      if (only && !only.has(id)) return false;
      if (exclude?.has(id)) return false;
      if (!term) return true;
      return [row.name, row.mc_number, row.dot_number].some((field) =>
        field?.toLowerCase().includes(term),
      );
    })
    .map(companyToOption);
};

/**
 * Part of the `company` source's query key: the rows come from the auth-me
 * cache, not the network, so the picker must re-key when that cache changes
 * (an access change, a rename, the realtime 4001 refetch). `"?"` = not known yet.
 */
export const companiesFingerprint = (rows: readonly CompanyOptionRow[] | undefined): string =>
  rows ? rows.map((row) => `${row.uuid}:${row.name ?? ""}`).join(",") : "?";

/**
 * Should a picker name each row's company? Only when the current selection
 * spans several companies (`useSingleCompanyId() === null`) and the picker is
 * not already scoped to one company (`params.companyUuid`) — otherwise every
 * row would repeat the same name.
 */
export const showsOptionCompany = ({
  singleCompanyId,
  companyUuid,
}: {
  singleCompanyId: string | null;
  companyUuid?: unknown;
}): boolean => singleCompanyId === null && !(typeof companyUuid === "string" && companyUuid.trim());

/**
 * The line under a row's label: the row's company (when `showCompany`) and the
 * source's hint ("Assigned to …", "Unassigned pool — …"), joined by " · ".
 * A row without a company — a pool unit, a system financial type — adds no
 * name: a pool unit's hint already says "Unassigned pool".
 */
export const optionSecondaryLine = (
  option: { company?: CompanySummary | null; hint?: string },
  showCompany: boolean,
): string | undefined => {
  const companyName = showCompany ? option.company?.name?.trim() : undefined;
  const line = [companyName, option.hint].filter(Boolean).join(" · ");
  return line || undefined;
};
