/** Sanitize weight / generic quantity: digits and at most one decimal separator. */
export function sanitizePositiveQuantityInput(raw: string): string {
  let s = raw.replace(/[^\d.]/g, "");
  const firstDot = s.indexOf(".");
  if (firstDot !== -1) {
    s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, "");
  }
  return s;
}

/** Sanitize rate field: strip currency symbols/spaces, one dot, up to two fraction digits. */
export function sanitizeUsdRateInput(raw: string): string {
  let s = raw.replace(/[$,\s]/g, "").replace(/[^\d.]/g, "");
  const firstDot = s.indexOf(".");
  if (firstDot !== -1) {
    const intPart = s.slice(0, firstDot);
    const frac = s.slice(firstDot + 1).replace(/\./g, "").slice(0, 2);
    s = intPart + "." + frac;
  }
  return s;
}

/** Parse a validated optional non-negative decimal string into API `number | null`. */
export function parseOptionalNonNegativeNumber(raw: string): number | null {
  const s = raw.trim();
  if (s === "" || s === ".") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function isValidOptionalNonNegativeNumberString(raw: string): boolean {
  const s = raw.trim();
  if (s === "" || s === ".") return true;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0;
}
