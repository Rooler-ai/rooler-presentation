import type { QueryConfig, ScopedRefConfig } from "./types";

/**
 * Narrow one reference field's picker with extra query params.
 *
 * The backend's `RefConfig` deliberately carries no scope — the same
 * `financial-types` endpoint backs deductions, pays, accessories and balances,
 * and baking one category into the reference would be wrong at the other six
 * sites. So the board that knows which kind it means says so:
 *
 * ```ts
 * scopeReferenceField(config, "financial_type.uuid", {
 *   filters: JSON.stringify({ category: { $eq: "balance" } }),
 * })
 * ```
 *
 * Returns a new config (the cached `/query-config` object is never mutated) and
 * is a no-op when the field is absent or isn't a reference — so a board keeps
 * working if the backend drops the picker again.
 */
export const scopeReferenceField = (
  config: QueryConfig | undefined,
  field: string,
  params: Record<string, string>,
): QueryConfig | undefined => {
  const fieldConfig = config?.filterable?.[field];
  if (!config || !fieldConfig?.ref) return config;

  const ref: ScopedRefConfig = { ...fieldConfig.ref, params };
  return {
    ...config,
    filterable: { ...config.filterable, [field]: { ...fieldConfig, ref } },
  };
};
