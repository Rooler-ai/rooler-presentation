/**
 * Keystroke sanitizers for US address inputs — the input-level twin of the
 * `stateSchema` / `zipCodeSchema` rules in `@/shared/schemas`.
 */

/** State: letters plus the separators of spelled-out names ("New York"). */
export function sanitizeStateInput(raw: string): string {
  return raw.replace(/[^A-Za-z .'-]/g, "");
}

/** ZIP: digits plus a single "+4" hyphen, capped at "12345-6789" length. */
export function sanitizeZipCodeInput(raw: string): string {
  let s = raw.replace(/[^\d-]/g, "");
  const firstDash = s.indexOf("-");
  if (firstDash !== -1) {
    s = s.slice(0, firstDash + 1) + s.slice(firstDash + 1).replace(/-/g, "");
  }
  return s.slice(0, 10);
}
