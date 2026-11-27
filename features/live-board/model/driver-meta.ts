/**
 * The driver's `meta` field ("Additional metadata as JSON string") is the only
 * per-driver storage the live board has, so the cells a no-load row makes
 * editable keep their value under one key inside it — Origin/Delivery's note
 * and the Appointment note are siblings in the same object.
 *
 * Legacy metas are free text with no agreed shape. That text predates the
 * structured form and IS the Origin/Delivery note, so only that key falls back
 * to it; reading it as an appointment would put one cell's text in another.
 */

export const ORIGIN_DELIVERY_META_KEY = "origin_delivery";

/** No-load rows have no appointment window to show — the dispatcher types one. */
export const APPOINTMENT_META_KEY = "appointment";

/**
 * The Note column. Unlike the two above — which stand in for a value the board
 * cannot derive on a no-load row — this one is a note in its own right and is
 * editable on every row, load or not.
 */
export const NOTE_META_KEY = "note";

export type DriverMetaNoteKey =
  | typeof ORIGIN_DELIVERY_META_KEY
  | typeof APPOINTMENT_META_KEY
  | typeof NOTE_META_KEY;

type MetaObject = Record<string, unknown>;

const parseMetaObject = (meta: string): MetaObject | null => {
  try {
    const parsed: unknown = JSON.parse(meta);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as MetaObject;
    }
  } catch {
    // Legacy plain-text meta — handled by the caller.
  }
  return null;
};

/**
 * The note to show for a driver under `key`: the structured value, or — for
 * Origin/Delivery alone — legacy free text as-is.
 */
export const readDriverMetaNote = (
  meta: string | null | undefined,
  key: DriverMetaNoteKey,
): string => {
  if (!meta) return "";
  const parsed = parseMetaObject(meta);
  if (parsed) {
    const value = parsed[key];
    return typeof value === "string" ? value : "";
  }
  return key === ORIGIN_DELIVERY_META_KEY ? meta : "";
};

/**
 * Merge the note into the driver's meta under `key`, preserving any other
 * structured keys. An empty note removes the key; a meta left with no keys
 * collapses to `null`. Legacy free text is superseded by the structured form
 * (it is what the Origin/Delivery note replaces, not a sibling to keep) — so a
 * first write through any key drops it.
 */
export const writeDriverMetaNote = (
  existingMeta: string | null | undefined,
  key: DriverMetaNoteKey,
  note: string,
): string | null => {
  const existing: MetaObject = (existingMeta && parseMetaObject(existingMeta)) || {};
  const trimmed = note.trim();
  const next: MetaObject = Object.fromEntries(
    Object.entries(existing).filter(([existingKey]) => existingKey !== key),
  );
  if (trimmed) next[key] = trimmed;
  return Object.keys(next).length > 0 ? JSON.stringify(next) : null;
};
