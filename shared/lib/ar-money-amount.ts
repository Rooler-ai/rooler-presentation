/**
 * Exact decimal money strings (AR API / paid-amount field) without floating-point.
 * Values are tracked as bigint cents internally.
 */

/** Parse a non-negative API decimal string into cents. Invalid → 0n. */
export function arDecimalApiStringToCents(value: string | null | undefined): bigint {
  if (value == null) return 0n;
  const trimmed = String(value).trim();
  if (trimmed === "" || trimmed === ".") return 0n;

  const negative = trimmed.startsWith("-");
  const s0 = negative ? trimmed.slice(1) : trimmed;
  const hasDot = s0.includes(".");

  const [wholeRaw, fracRest = ""] = s0.split(".");
  const wholeStr =
    (wholeRaw ?? "").replace(/[^\d]/g, "").replace(/^0+(?=\d)/u, "") || "0";

  try {
    if (!hasDot) {
      let cents = BigInt(wholeStr) * 100n;
      if (negative) cents = -cents;
      return cents < 0n ? 0n : cents;
    }

    const fracDigits = (fracRest.split(".")[0] ?? "").replace(/[^\d]/g, "");
    const fracTwo = (fracDigits + "00").slice(0, 2);
    let cents = BigInt(wholeStr) * 100n + BigInt(fracTwo);
    if (negative) cents = -cents;
    return cents < 0n ? 0n : cents;
  } catch {
    return 0n;
  }
}

/** Positive cents → minimal string for inputs/API (no float). */
export function centsToPositiveAmountInputString(cents: bigint): string {
  if (cents <= 0n) return "0";
  const intPart = cents / 100n;
  const frac = cents % 100n;
  if (frac === 0n) return intPart.toString();

  const fracNum = Number(frac);
  const fracStr = fracNum.toString().padStart(2, "0").replace(/0+$/u, "");
  return `${intPart}.${fracStr}`;
}

/**
 * Paid amount text field: digits, optional single `.` and up to 2 fractional digits.
 */
export function sanitizeArPaidAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) return cleaned;

  const intPart = cleaned.slice(0, firstDot).replace(/[^\d]/g, "");
  const frac = cleaned
    .slice(firstDot + 1)
    .replace(/\./g, "")
    .replace(/[^\d]/g, "")
    .slice(0, 2);

  if (frac.length === 0) {
    return intPart;
  }
  return `${intPart}.${frac}`;
}
