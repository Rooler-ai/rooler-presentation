import { z } from "zod";

import { isValidOptionalNonNegativeNumberString } from "@/shared/lib/quantity-rate-input";

/**
 * Optional on purpose: a load read off a rate confirmation can arrive without a
 * rate or a weight, and the edit form must not refuse to save the rest of it
 * until someone invents one. Blank is allowed; what is typed must be a number.
 */
const optionalNonNegativeNumberString = (fieldLabel: string) =>
  z
    .string()
    .trim()
    .refine((s) => isValidOptionalNonNegativeNumberString(s), {
      message: `Enter a valid ${fieldLabel}`,
    });

export const editLoadFormSchema = z.object({
  /** `null` = keep the current status; only terminal transitions are allowed by the API. */
  status: z.enum(["completed", "cancelled"]).nullable(),
  load_number: z.string().trim().min(1, "Load number is required"),
  commodity: z.string(),
  rate: optionalNonNegativeNumberString("rate"),
  weight: optionalNonNegativeNumberString("weight"),
  broker_uuid: z.string().min(1, "Select a broker").guid("Select a broker"),
  /** Two slots of ONE "Dispatcher" control — at most one is non-null (BAC-384). */
  dispatcher_uuid: z.guid().nullable(),
  assigned_team_uuid: z.guid().nullable(),
});

/** Inline-edit form on the load-details page — maps 1:1 to `UpdateLoadRequest`. */
export type EditLoadFormValues = z.infer<typeof editLoadFormSchema>;
