import type { FieldConfig, QueryConfig } from "./types";

/** Backend field name → human label (`truck_number` → `Truck Number`). */
export function humanize(field: string): string {
  return field.replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Numeric/date/time fields — rendered with an operator glyph + input/calendar. */
export function isComparisonType(type: string | undefined): boolean {
  return (
    type === "integer" ||
    type === "number" ||
    type === "datetime" ||
    type === "date" ||
    type === "time"
  );
}

/**
 * What to call a field in the UI.
 *
 * `query-config` names every field, and that name is the default: one wording
 * per field across every board that filters on it, and a field the backend adds
 * later arrives already named. A board passes `overrides` only when its own
 * context demands different wording — an explicit override wins, or it would be
 * a prop that silently does nothing. `humanize` is the last resort, for a
 * config old enough to predate `label`.
 *
 * If a label reads wrong everywhere, fix it in `query-config` rather than
 * overriding it per board.
 */
export function fieldLabel(
  fieldConfig: FieldConfig | undefined,
  field: string,
  overrides?: Record<string, string>,
): string {
  return overrides?.[field] || fieldConfig?.label || humanize(field);
}

/**
 * Can this endpoint filter `field` with `op`?
 *
 * `query-config` is the only source of truth for that — the OpenAPI spec
 * describes `filters` as an opaque JSON blob. Callers that build a filter
 * fragment in code (toolbar "views", saved presets) use this to check the
 * endpoint really supports it rather than assuming, and to hide the control
 * when it doesn't. Returns `false` while the config is still loading.
 */
export function supportsFilter(
  config: QueryConfig | undefined,
  field: string,
  op: string,
): boolean {
  return Boolean(config?.filterable?.[field]?.operators?.includes(op));
}
