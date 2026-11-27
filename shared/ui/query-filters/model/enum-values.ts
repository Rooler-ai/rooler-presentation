import type { FieldConfig } from "./types";

/** One selectable value of an `enum` / `kind: "select"` field. */
export interface EnumValue {
  /** Raw value sent in `?filters=`. */
  value: string;
  /** The backend's display text for this value. */
  label?: string;
}

/**
 * Normalize a field's `values` into `{ value, label }[]`.
 *
 * `query-config` ships `[{value, label}]`, and the label matters: it is derived
 * from the enum's member name, not its wire value, so `EdiTransactionType`'s
 * `"204"` reads as "Load tender" where humanizing the value could only ever
 * produce "204".
 *
 * The older bare-string form and the sibling-map form (`value_labels`) are
 * still accepted, so a cached or hand-authored config never breaks the panel.
 * Where no label is given the caller falls back to `humanize(value)`.
 */
export function enumValues(fieldConfig: FieldConfig | undefined): EnumValue[] {
  const raw = (fieldConfig as { values?: unknown } | undefined)?.values;
  if (!Array.isArray(raw)) return [];

  const labels = (fieldConfig as { value_labels?: unknown } | undefined)?.value_labels;
  const labelOf =
    labels && typeof labels === "object"
      ? (value: string) => {
          const label = (labels as Record<string, unknown>)[value];
          return typeof label === "string" && label.trim() ? label : undefined;
        }
      : () => undefined;

  const out: EnumValue[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      if (item !== "") out.push({ value: item, label: labelOf(item) });
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const value = record.value;
    if (typeof value !== "string" || value === "") continue;
    const label = record.label;
    out.push({
      value,
      label: typeof label === "string" && label.trim() ? label : labelOf(value),
    });
  }
  return out;
}
