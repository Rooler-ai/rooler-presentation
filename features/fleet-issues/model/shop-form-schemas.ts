/**
 * Zod schemas for the two repair-shop forms (search box, quote dialog).
 *
 * Feature-local on purpose: `shared/schemas` holds the detail-page edit-card
 * schemas that several slices reuse — these two only ever back the repair-shop
 * panel of this feature's detail page, so they stay next to it.
 */
import { z } from "zod";

/**
 * A 2-dp decimal, typed by a human. The backend stores `quoted_price` as a
 * `Decimal` and `ShopSelectRequest` types it `number | string | null`, which
 * makes it dangerously easy to hand it a float. Matching the STRING here keeps
 * the value the dispatcher typed intact all the way to the wire — no
 * `Number()`, no `toFixed()`, no binary-float rounding.
 */
const QUOTED_PRICE_PATTERN = /^\d{1,9}(\.\d{1,2})?$/;

export const shopSearchFormSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, "Describe what needs fixing")
    // 255 is the backend's own `ShopSearchCreate.query` maxLength.
    .max(255, "Keep the search under 255 characters"),
  /**
   * Optional radius in miles — empty means "let Google use its default bias"
   * (~25km around the issue), which is what the backend does when the field is
   * omitted. Kept as a string because it is an `<input>` value; the caller
   * converts it once, at the edge.
   */
  radius_miles: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" || (/^\d{1,3}$/.test(value) && Number(value) >= 1 && Number(value) <= 500),
      "Enter a radius between 1 and 500 miles",
    ),
});

export type ShopSearchFormValues = z.infer<typeof shopSearchFormSchema>;

export const shopQuoteFormSchema = z.object({
  /** Empty is allowed: a shop can be chosen before it has quoted a number. */
  quoted_price: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || QUOTED_PRICE_PATTERN.test(value),
      "Enter a price like 450 or 450.00",
    ),
  quoted_for: z.string().trim().max(500, "Keep the description under 500 characters"),
});

export type ShopQuoteFormValues = z.infer<typeof shopQuoteFormSchema>;
