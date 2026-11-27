/**
 * A UI preference kept in `localStorage` as JSON — a panel's width, a pinned
 * list, a remembered filter. Every access is wrapped and silent: a browser with
 * site data blocked throws on the accessor itself, a quota can be full, an old
 * value can be malformed — and a preference is never worth breaking a page or
 * logging an event over. The reader hands back `unknown`: the caller checks
 * the shape, because what is in storage was written by another version of the
 * app, or by hand.
 *
 * The caller passes the full key. A preference that depends on who is signed
 * in or on the organization needs that in the key (`usePreferenceScope`,
 * `entities/user`); for a remembered *string* inside a component use
 * `useRememberedValue` (`shared/hooks`).
 */

/** Told about a failed access by a caller that wants to say something; most do not. */
type OnPreferenceError = (error: unknown) => void;

/** The parsed value under `key`; `undefined` when absent, unreadable or not JSON (also on the server). */
export function readJsonPreference(key: string, onError?: OnPreferenceError): unknown {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch (error) {
    onError?.(error);
    return undefined;
  }
}

/** Stores `value` as JSON under `key`. A failure loses the preference and nothing else. */
export function writeJsonPreference(
  key: string,
  value: unknown,
  onError?: OnPreferenceError,
): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // Storage full or blocked.
    onError?.(error);
  }
}

/** Removes `key` (a legacy key after a migration, a cleared preference). */
export function forgetPreference(key: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage blocked.
  }
}
