import { enumValues } from "./enum-values";
import type { FieldConfig } from "./types";

/**
 * Which editor a field gets. This is `query-config`'s `kind` — the backend's
 * own widget hint — narrowed to what the panel implements.
 */
export type FilterWidget =
  | "text"
  | "number"
  | "boolean"
  | "date"
  | "datetime"
  | "time"
  | "select"
  | "reference"
  | "exists"
  | "geo";

const WIDGETS = new Set<string>([
  "text",
  "number",
  "boolean",
  "date",
  "datetime",
  "time",
  "select",
  "reference",
  "exists",
  "geo",
]);

/** Fallback for a config that predates `kind` (or ships an unknown one). */
function widgetFromType(type: string | undefined): FilterWidget {
  switch (type) {
    case "enum":
      return "select";
    case "integer":
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "date":
      return "date";
    case "datetime":
      return "datetime";
    case "time":
      return "time";
    case "reference":
      return "reference";
    case "relationship":
      return "exists";
    case "geo":
      return "geo";
    default:
      return "text";
  }
}

/**
 * Resolve a field's widget, degrading rather than rendering something broken:
 * a `reference` without `ref` metadata, or a `select` with no values, has
 * nothing to pick from, so it falls back to a plain text input. An unknown
 * `kind` (a widget the backend adds before we implement it) falls back through
 * `type`, and ultimately to text — per the contract's "unknown kind → text".
 */
export function fieldWidget(fieldConfig: FieldConfig | undefined): FilterWidget {
  if (!fieldConfig) return "text";
  const widget = WIDGETS.has(fieldConfig.kind)
    ? (fieldConfig.kind as FilterWidget)
    : widgetFromType(fieldConfig.type);

  if (widget === "reference" && !fieldConfig.ref) return "text";
  if (widget === "select" && enumValues(fieldConfig).length === 0) return "text";
  return widget;
}

/**
 * Widgets the panel can actually render. `geo` needs a map point picker we
 * don't have yet, so those fields are hidden from the field list instead of
 * being offered as something they aren't (tracked separately).
 */
export function isRenderableWidget(widget: FilterWidget): boolean {
  return widget !== "geo";
}
