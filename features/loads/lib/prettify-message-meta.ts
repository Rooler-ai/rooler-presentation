/**
 * Turn the raw meta blob a rendered dispatch message carries into readable
 * lines: `{'bol': '198281', 'order': '3496029'}` becomes
 *
 *     BOL: 198281
 *     ORDER: 3496029
 *
 * The blob arrives already baked into `rendered_message` by the backend's
 * template renderer, which stringifies the load's `meta` dict. Note the single
 * quotes: that is Python's `str(dict)`, NOT JSON — `JSON.parse` throws on it —
 * so the pairs are read out directly rather than round-tripped through a JSON
 * parser.
 *
 * Deliberately forgiving. A blob that doesn't look like key/value pairs is left
 * exactly as it was found, because a dispatch preview showing the message
 * mangled is worse than one showing it raw.
 */

/** A brace-delimited run with no nesting — the shape `str(dict)` produces. */
const BLOB_RE = /\{[^{}]*\}/g;

/**
 * One `key: value` pair. The key is quoted; the value is either quoted (and may
 * contain commas, which is why it can't be split on `,`) or a bare literal —
 * a number, or Python's `None` / `True` / `False`.
 */
const PAIR_RE = /(['"])(.*?)\1\s*:\s*(?:(['"])(.*?)\3|([^,}]+))/g;

/** Python/JS nulls both read as "no value". */
const NULLISH = new Set(["none", "null", "nan", "undefined", ""]);

/** `bol` → `BOL`, `pickup_number` → `PICKUP NUMBER`. */
export const formatMetaKey = (key: string): string =>
  key.trim().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toUpperCase();

/**
 * An empty value keeps its line and shows an em dash — the same "nothing here"
 * the rest of the app uses. Dropping the line instead would quietly hide that
 * the load is missing a reference the driver was supposed to get.
 */
const formatMetaValue = (value: string): string => {
  const trimmed = value.trim();
  return NULLISH.has(trimmed.toLowerCase()) ? "—" : trimmed;
};

export interface MetaPair {
  key: string;
  value: string;
}

/** The pairs inside one blob, already formatted. Empty when it isn't a dict. */
export function parseMetaBlob(blob: string): MetaPair[] {
  const pairs: MetaPair[] = [];
  // `matchAll` needs a fresh lastIndex — the regex is module-level and global.
  PAIR_RE.lastIndex = 0;
  for (const match of blob.matchAll(PAIR_RE)) {
    const key = formatMetaKey(match[2] ?? "");
    if (!key) continue;
    const raw = match[4] !== undefined ? match[4] : (match[5] ?? "");
    pairs.push({ key, value: formatMetaValue(raw) });
  }
  return pairs;
}

/**
 * Rewrite every meta blob in a rendered message as `KEY: value` lines.
 *
 * Only blobs that actually yield pairs are touched, so a template that happens
 * to contain braces — a stray `{}`, a leftover `{{var}}` the renderer could not
 * resolve — passes through untouched.
 */
export function prettifyMessageMeta(message: string): string {
  if (!message.includes("{")) return message;

  return message.replace(BLOB_RE, (blob) => {
    const pairs = parseMetaBlob(blob);
    if (pairs.length === 0) return blob;
    return pairs.map(({ key, value }) => `${key}: ${value}`).join("\n");
  });
}
