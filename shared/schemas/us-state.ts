import { z } from "zod";

import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";

/** The two-letter codes a state field accepts: the 50 states and DC. */
export const US_STATE_CODES: ReadonlySet<string> = new Set(
  US_STATE_OPTIONS.map((option) => option.value),
);

export const isUsStateCode = (value: string): boolean =>
  US_STATE_CODES.has(value.trim().toUpperCase());

/**
 * A state typed by hand that may stay blank: anything entered must be a real
 * US state or DC, not just two letters — "XX" was a typo nobody caught until
 * the court's time zone came out empty.
 */
export const optionalUsStateSchema = (message = "Use a US state's two letters, like TX.") =>
  z
    .string()
    .trim()
    .refine((value) => value === "" || isUsStateCode(value), message);
