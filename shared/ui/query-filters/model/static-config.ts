import type { FieldConfig } from "./types";

/**
 * Builders for a hand-authored `QueryConfig` — for boards whose endpoint has no
 * `/query-config` and takes discrete params instead of the `filters` envelope
 * (the live board, the gross board). The shape is exactly what `query-config`
 * serves, so the panel and the quick filters render it the same way.
 */

/** A searchable entity picker over a list endpoint; multi-select (`$in`) unless told otherwise. */
export const referenceFilterField = (
  label: string,
  entity: string,
  searchEndpoint: string,
  labelKey: string,
  operators: string[] = ["$in"],
): FieldConfig => ({
  type: "reference",
  kind: "reference",
  label,
  operators,
  values: null,
  ref: { entity, search_endpoint: searchEndpoint, value_key: "uuid", label_key: labelKey },
});
