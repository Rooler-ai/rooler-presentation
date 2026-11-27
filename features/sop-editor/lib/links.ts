import { isSafeSopUrl } from "../model/content-allowlist";

/**
 * What the user typed as a link or a picture's address, as the backend keeps
 * it, or `null` when it can't be: a bare "fmcsa.dot.gov" becomes
 * `https://fmcsa.dot.gov`, an e-mail address `mailto:`; anything else must
 * already be `https://`, `http://`, `mailto:` or a Rooler file path.
 */
export function normalizeSopLink(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (isSafeSopUrl(value)) return value;
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(value)) return `mailto:${value}`;
  if (
    !/^[a-z][a-z0-9+.-]*:/i.test(value) &&
    !value.startsWith("/") &&
    /^[^\s]+\.[^\s]+$/.test(value)
  ) {
    return `https://${value}`;
  }
  return null;
}
