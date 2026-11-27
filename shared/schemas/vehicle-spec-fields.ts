import { z } from "zod";

import { TRI_STATE_VALUES } from "@/shared/lib/tri-state";

/**
 * Field schemas shared by the truck and trailer "Specifications" edit forms.
 * Numbers are typed as text (empty = "not set") and converted by the feature's
 * diff mapper.
 */

/** "" or a whole number ≥ 0 — the API takes integers for every spec figure. */
export const optionalNonNegativeInt = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || (/^\d+$/.test(value) && Number.isFinite(Number(value))),
    "Enter a whole number",
  );

/** A whole number from 0 to `max` (the API's bound), or empty. */
export const optionalIntUpTo = (max: number, unit?: string) =>
  optionalNonNegativeInt.refine(
    (value) => value === "" || Number(value) <= max,
    `Enter at most ${max.toLocaleString("en-US")}${unit ? ` ${unit}` : ""}`,
  );

/** A nullable boolean as a select: "yes" | "no" | "unknown" (unknown → null). */
export const triStateField = z.enum(TRI_STATE_VALUES);
