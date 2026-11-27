import { z } from "zod";

/**
 * US address atoms, shared by any form with State / ZIP inputs (places,
 * vendors, drivers). State accepts a 2-letter code or a spelled-out name —
 * letters plus the separators names use; ZIP is 5 digits with an optional +4.
 */
export const stateSchema = z
  .string()
  .trim()
  .min(1, "State is required")
  .regex(/^[A-Za-z][A-Za-z .'-]*$/, "Enter a valid state");

export const zipCodeSchema = z
  .string()
  .trim()
  .min(1, "ZIP code is required")
  .regex(/^\d{5}(?:-\d{4})?$/, "Enter a valid ZIP code");

/** Optional variants — empty means "not provided", anything typed must be valid. */
export const optionalStateSchema = z
  .string()
  .trim()
  .regex(/^$|^[A-Za-z][A-Za-z .'-]*$/, "Enter a valid state");

export const optionalZipCodeSchema = z
  .string()
  .trim()
  .regex(/^$|^\d{5}(?:-\d{4})?$/, "Enter a valid ZIP code");
