const FIELD_KEY_PATTERN = /data-field="([^"]+)"/g;

/** Every field key placed in the document's HTML, in order (repeats kept). */
export function fieldKeysInHtml(html: string): string[] {
  return Array.from(html.matchAll(FIELD_KEY_PATTERN), (match) => match[1] ?? "").filter(Boolean);
}

/**
 * The backend's two placement rules, checked before save so they show while
 * typing (the save's 422 stays the authority):
 * - a place for the driver to sign (`driver_signature`);
 * - a field for the carrier needs `carrier_signature` too.
 */
export function documentHints(fieldKeys: readonly string[]): string[] {
  const keys = new Set(fieldKeys);
  const hints: string[] = [];
  if (!keys.has("driver_signature")) {
    hints.push("Add a place for the driver to sign: insert the driver's signature field.");
  }
  const hasCarrierField = [...keys].some((key) => key.startsWith("carrier_"));
  if (hasCarrierField && !keys.has("carrier_signature")) {
    hints.push("A field you fill needs your signature too: insert the carrier signature field.");
  }
  return hints;
}
