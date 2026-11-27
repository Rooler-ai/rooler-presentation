import type { ExportColumnInfo } from "@/shared/api/generated/models";

// Bare identifier columns (`uuid`, `broker_uuid`, …). When a column carries an
// `fk_natural_key` the backend exports a human value (e.g. the broker name)
// instead of the raw id, so it is NOT a raw uuid and stays selectable.
const RAW_UUID_NAME = /(^|_)uuid$/i;

/** A raw identifier column — we don't let users export those. */
export function isRawUuidColumn(col: ExportColumnInfo): boolean {
  return RAW_UUID_NAME.test(col.name) && !col.fk_natural_key;
}

/** Columns offered in the export dialog — raw uuid identifiers removed. */
export function selectableExportColumns(columns: ExportColumnInfo[]): ExportColumnInfo[] {
  return columns.filter((col) => !isRawUuidColumn(col));
}

/**
 * Human-readable label for an export column: snake_case → Title Case. For FK
 * columns (`*_uuid` with a natural key) the `_uuid` suffix is dropped so the
 * label reads "Broker" rather than "Broker Uuid".
 */
export function exportColumnLabel(col: ExportColumnInfo): string {
  const base = col.fk_natural_key ? col.name.replace(/_uuid$/i, "") : col.name;
  return base
    .replace(/[._]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

/** A column the owning table declares for its export, by backend field + label. */
export interface TableExportColumn {
  field: string;
  label: string;
}

/** Uniform shape the export dialog renders: backend field name + display label. */
export interface ResolvedExportColumn {
  name: string;
  label: string;
}

/**
 * Strict WYSIWYG: offer exactly the columns the table declares, in its order,
 * intersected with what the backend can actually export — so a renamed/stale
 * field silently drops instead of being sent and erroring.
 */
export function resolveStrictExportColumns(
  tableColumns: readonly TableExportColumn[],
  backend: readonly ExportColumnInfo[],
): ResolvedExportColumn[] {
  const exportable = new Set(backend.map((c) => c.name));
  return tableColumns
    .filter((c) => exportable.has(c.field))
    .map((c) => ({ name: c.field, label: c.label }));
}

/**
 * How a table's declared columns apply: `"strict"` offers only them (WYSIWYG);
 * `"extend"` offers every selectable backend column, the declared ones first
 * and under their own labels.
 */
export type TableExportColumnsMode = "strict" | "extend";

/**
 * `"extend"` mode: the declared columns first (in their order, with their
 * labels, dropped when the backend doesn't export them), then every other
 * selectable backend column under its humanized name — so a column the backend
 * adds or renames still reaches the dialog instead of silently disappearing.
 */
export function resolveExtendedExportColumns(
  tableColumns: readonly TableExportColumn[],
  backend: readonly ExportColumnInfo[],
): ResolvedExportColumn[] {
  const declared = resolveStrictExportColumns(tableColumns, backend);
  const declaredNames = new Set(declared.map((c) => c.name));
  const rest = fallbackExportColumns(backend).filter((c) => !declaredNames.has(c.name));
  return [...declared, ...rest];
}

/** Backend-driven fallback for tables that haven't declared an export view. */
export function fallbackExportColumns(
  backend: readonly ExportColumnInfo[],
): ResolvedExportColumn[] {
  return selectableExportColumns([...backend]).map((c) => ({
    name: c.name,
    label: exportColumnLabel(c),
  }));
}
