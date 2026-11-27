import type { Load } from "../../model/types";

/** One "Additional information" row — the editable projection of a `load.meta` entry. */
export interface LoadMetaRow {
  key: string;
  value: string;
}

function stringifyMetaValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export function metaToRows(meta: Load["meta"]): LoadMetaRow[] {
  if (!meta) return [];
  return Object.entries(meta).map(([key, value]) => ({ key, value: stringifyMetaValue(value) }));
}

/**
 * Rebuilds the `meta` object from the edited rows. Untouched rows keep their
 * original (possibly non-string) value so editing one field can't stringify the rest.
 */
export function rowsToMeta(meta: Load["meta"], rows: LoadMetaRow[]): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const row of rows) {
    const key = row.key.trim();
    if (!key) continue;
    const original = meta?.[key];
    next[key] =
      original !== undefined && stringifyMetaValue(original) === row.value ? original : row.value;
  }
  return next;
}

export function sameMeta(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const aKeys = Object.keys(a).sort();
  const bKeys = Object.keys(b).sort();
  if (aKeys.length !== bKeys.length) return false;
  if (aKeys.some((key, i) => key !== bKeys[i])) return false;
  return aKeys.every((key) => JSON.stringify(a[key]) === JSON.stringify(b[key]));
}
