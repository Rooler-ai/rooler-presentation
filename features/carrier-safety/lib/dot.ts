/**
 * The carrier's id in a canonical form: digits only, no leading zeros. The
 * backend accepts `54283`, `USDOT 54283` and `0054283` alike (handoff §0);
 * normalising before a value reaches the URL or a query key keeps the three
 * spellings on one cache entry. `null` when there are no digits.
 */
export function normalizeDot(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const digits = String(value).replace(/\D/g, "").replace(/^0+/, "");
  return digits === "" ? null : digits;
}
