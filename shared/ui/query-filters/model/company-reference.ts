import type { QueryConfig, RefConfig } from "./types";

/** The querykit path of a company-owned row's company — `filters={"company.uuid":{"$in":[…]}}`. */
export const COMPANY_UUID_FIELD = "company.uuid";

/**
 * The picker of a company field. Its options never come from the network:
 * the accessible companies are already in the auth-me cache (see
 * `use-entity-search`), so `search_endpoint` is empty on purpose.
 */
export const COMPANY_REF: RefConfig = {
  entity: "companies",
  search_endpoint: "",
  value_key: "uuid",
  label_key: "name",
};

/**
 * A reference whose options are the accessible companies — ours, or one the
 * backend may emit later naming the companies entity / route. Resolved from
 * the auth-me cache either way: no request, labels always known.
 */
export const isCompanyRef = (ref: RefConfig | null | undefined): boolean =>
  Boolean(ref) &&
  (ref!.entity === "companies" ||
    ref!.entity === "company" ||
    /\/companies\/?$/.test(ref!.search_endpoint));

/**
 * `/query-config` lists `company.uuid` as a plain `uuid` / `kind: "text"` field
 * with `ref: null` (`Company` has no `__reference__`), which would render a
 * free-text uuid box. Recognise it by its PATH and turn it into a company
 * picker. It narrows INSIDE the `?company=` selection — the selection itself
 * stays the header picker's, never a filter. Returns a new config (the cached
 * one is never mutated); a no-op when the field is absent or already a
 * company picker.
 */
export const withCompanyReference = (config: QueryConfig): QueryConfig => {
  const field = config.filterable?.[COMPANY_UUID_FIELD];
  if (!field || (field.kind === "reference" && isCompanyRef(field.ref))) return config;
  return {
    ...config,
    filterable: {
      ...config.filterable,
      [COMPANY_UUID_FIELD]: { ...field, kind: "reference", ref: COMPANY_REF, label: "Company" },
    },
  };
};
