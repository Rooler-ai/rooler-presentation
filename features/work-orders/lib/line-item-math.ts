/**
 * Client-side preview math for the WO line-items editor. The backend is the
 * source of truth for stored totals (recomputed on save); this only drives the
 * live per-row / subtotal preview while editing, so plain Number arithmetic is
 * acceptable.
 */

export interface LineItemAmounts {
  parts_cost?: number | string | null;
  parts_qty?: number | string | null;
  labor_cost?: number | string | null;
  labor_hours?: number | string | null;
}

const num = (value: number | string | null | undefined): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** Per-row total: parts_cost·parts_qty + labor_cost·labor_hours. */
export function computeLineItemTotal(row: LineItemAmounts): number {
  return num(row.parts_cost) * num(row.parts_qty) + num(row.labor_cost) * num(row.labor_hours);
}

/** Sum of every row's total (the parts+labor subtotal). */
export function computeLinesSubtotal(rows: LineItemAmounts[]): number {
  return rows.reduce((sum, row) => sum + computeLineItemTotal(row), 0);
}

/**
 * Resolve a tax/fee charge: when `isPercent`, `value` is a percentage of
 * `base`; otherwise it's a flat amount. Returns a number (preview only).
 */
export function computeCharge(
  base: number,
  value: number | string | null | undefined,
  isPercent: boolean,
): number {
  const v = num(value);
  return isPercent ? (base * v) / 100 : v;
}

/**
 * Whether the grand total printed on an invoice disagrees with the one computed
 * from its extracted lines. Compared in cents — both are money, and 1403.85 vs
 * 1403.850 is not a disagreement. A missing or unreadable figure on either side
 * is "nothing to compare", not a mismatch.
 */
export function totalsDisagree(
  printed: number | string | null | undefined,
  computed: number | string | null | undefined,
): boolean {
  const cents = (value: number | string | null | undefined): number | null => {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return Number.isFinite(value) ? Math.round(value * 100) : null;
    // Number("") is 0 — a figure with no digits in it is unreadable, not zero.
    const digits = value.replace(/[^0-9.-]/g, "");
    const n = digits ? Number(digits) : NaN;
    return Number.isFinite(n) ? Math.round(n * 100) : null;
  };
  const a = cents(printed);
  const b = cents(computed);
  return a !== null && b !== null && a !== b;
}
