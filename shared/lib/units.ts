/**
 * Metric → US display units. The backend stores some measurements the way a
 * device or a provider reports them (centimetres, metres, kilograms); the app
 * is US-facing and shows feet-inches, miles / feet and pounds.
 *
 * Every formatter returns `null` for a value that is missing or not a finite
 * number, so the caller decides what "unknown" looks like (leave the fact out,
 * or print "—").
 */

import { metresToMiles } from "./geo";

const CM_PER_INCH = 2.54;
const INCHES_PER_FOOT = 12;
const FEET_PER_METRE = 3.280_839_895;
const LBS_PER_KG = 2.204_622_621_8;
/** Below a tenth of a mile a distance reads better in feet. */
const FEET_BELOW_MILES = 0.1;

const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const oneDecimalFmt = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const cmToInches = (cm: number): number => cm / CM_PER_INCH;
export const metresToFeet = (metres: number): number => metres * FEET_PER_METRE;
export const kgToLbs = (kg: number): number => kg * LBS_PER_KG;

/** Inches → `13' 6"` (whole inches, rounded; `12' 0"` keeps its inches). */
export const formatFeetInches = (inches: number | null | undefined): string | null => {
  if (!isNumber(inches) || inches < 0) return null;
  const total = Math.round(inches);
  return `${Math.floor(total / INCHES_PER_FOOT)}' ${total % INCHES_PER_FOOT}"`;
};

/** Centimetres → `12' 6"`. */
export const formatFeetInchesFromCm = (cm: number | null | undefined): string | null =>
  isNumber(cm) ? formatFeetInches(cmToInches(cm)) : null;

/** Kilograms → `80,000 lbs`. */
export const formatLbsFromKg = (kg: number | null | undefined): string | null =>
  isNumber(kg) && kg >= 0 ? `${intFmt.format(Math.round(kgToLbs(kg)))} lbs` : null;

/**
 * Metres → a short road distance: `330 ft` (to the nearest ten) under a tenth
 * of a mile, `0.7 mi` up to ten miles, `24 mi` beyond.
 */
export const formatDistanceFromMetres = (metres: number | null | undefined): string | null => {
  if (!isNumber(metres) || metres < 0) return null;
  const miles = metresToMiles(metres);
  if (miles < FEET_BELOW_MILES) {
    return `${intFmt.format(Math.round(metresToFeet(metres) / 10) * 10)} ft`;
  }
  return miles < 10 ? `${oneDecimalFmt.format(miles)} mi` : `${intFmt.format(miles)} mi`;
};
