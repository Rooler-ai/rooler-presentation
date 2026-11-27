import { z } from "zod";

/**
 * A truck's IFTA decals for one license year (§35, `POST` / `PATCH
 * /trucks/{uuid}/ifta-decals`). Only the year is required — a record can be
 * started when the decals are ordered and filled in as they arrive. Empty
 * strings mean "not set" and go out as `null` (features/trucks/lib/ifta-decal-form.ts).
 */

const optionalTrimmed = z.string().trim();

export const IFTA_DECAL_YEAR_MIN = 2000;
export const IFTA_DECAL_YEAR_MAX = 2100;

export const iftaDecalFormSchema = z.object({
  year: z
    .string()
    .trim()
    .min(1, "Year is required")
    .refine(
      (value) =>
        /^\d{4}$/.test(value) &&
        Number(value) >= IFTA_DECAL_YEAR_MIN &&
        Number(value) <= IFTA_DECAL_YEAR_MAX,
      `Enter a year from ${IFTA_DECAL_YEAR_MIN} to ${IFTA_DECAL_YEAR_MAX}`,
    ),
  /** As printed on the decals, e.g. "TX 0482113 / 0482114". */
  decal_numbers: optionalTrimmed,
  /** Two-letter base jurisdiction — a US state or a Canadian province. */
  base_jurisdiction: optionalTrimmed.refine(
    (value) => value === "" || /^[A-Z]{2}$/.test(value),
    "Use the two-letter code, e.g. TX",
  ),
  ordered_on: optionalTrimmed,
  received_on: optionalTrimmed,
  applied_on: optionalTrimmed,
  note: optionalTrimmed,
});

export type IftaDecalFormValues = z.infer<typeof iftaDecalFormSchema>;
