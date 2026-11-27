import { z } from "zod";

/** Oldest model year the fleet forms accept — anything below reads as a typo. */
export const MIN_VEHICLE_YEAR = 1900;

/**
 * Upper bound: the current calendar year. A truck or trailer that exists in the
 * fleet cannot have been built in the future, so a later year is always a typo.
 * Read at parse time rather than module load so a tab left open across New Year
 * doesn't keep rejecting the new year.
 */
export function maxVehicleYear(): number {
  return new Date().getFullYear();
}

/** Blank passes — the field is optional everywhere it's used. */
export function isValidVehicleYear(raw: string): boolean {
  const s = raw.trim();
  if (s === "") return true;
  const year = Number(s);
  return Number.isInteger(year) && year >= MIN_VEHICLE_YEAR && year <= maxVehicleYear();
}

export function vehicleYearMessage(): string {
  return `Enter a valid year (${MIN_VEHICLE_YEAR}–${maxVehicleYear()})`;
}

/**
 * Optional model-year field, kept a string through the form so a half-typed
 * year never becomes NaN mid-keystroke (the mappers parse it). Shared by the
 * truck/trailer create wizards so the bound is stated once; the detail-page
 * edit panels reuse `isValidVehicleYear` on their own trimmed field.
 */
export const optionalVehicleYearSchema = z.string().superRefine((raw, ctx) => {
  if (isValidVehicleYear(raw)) return;
  ctx.addIssue({ code: z.ZodIssueCode.custom, message: vehicleYearMessage() });
});
