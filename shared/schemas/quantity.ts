import { z } from "zod";

/**
 * Optional units-of-the-amount field for AP lines (charge / pay / recurring):
 * empty = "just a flat amount", anything typed must be a positive number.
 * Up to 4 decimals — the canonical unit is miles (1,240.5) but fuel gallons
 * and hour fractions occur too.
 */
export const optionalQuantitySchema = z
  .string()
  .trim()
  .regex(/^$|^\d+(\.\d{1,4})?$/, "Use digits only, up to 4 decimals")
  .refine((s) => s === "" || Number(s) > 0, "Quantity must be greater than 0");

/** Keystroke sanitizer for quantity inputs — digits and one dot. */
export function sanitizeQuantityInput(raw: string): string {
  let s = raw.replace(/[^\d.]/g, "");
  const firstDot = s.indexOf(".");
  if (firstDot !== -1) {
    s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, "");
  }
  return s;
}

/**
 * The "how it was reached" caption under a quantity-carrying amount —
 * `1,240.5 × $0.05` (unit rate = amount ÷ quantity for charge/pay lines).
 * Null when either part is missing/unparseable, so callers render nothing.
 */
export function formatQuantityRate(
  amount: string | null | undefined,
  quantity: string | null | undefined,
): string | null {
  const total = Number(amount);
  const qty = Number(quantity);
  if (!amount || !quantity || !Number.isFinite(total) || !Number.isFinite(qty) || qty <= 0) {
    return null;
  }
  const rate = total / qty;
  const rateText = rate.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    // Cents-per-mile rates need the extra places ($0.05 vs $0.0484).
    maximumFractionDigits: rate < 1 ? 4 : 2,
  });
  return `${qty.toLocaleString("en-US", { maximumFractionDigits: 4 })} × ${rateText}`;
}
