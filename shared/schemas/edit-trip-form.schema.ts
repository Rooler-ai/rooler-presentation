import { z } from "zod";

import { isValidOptionalNonNegativeNumberString } from "@/shared/lib/quantity-rate-input";

const milesString = (fieldLabel: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter ${fieldLabel}`)
    .refine((s) => isValidOptionalNonNegativeNumberString(s), {
      message: `Enter valid ${fieldLabel}`,
    });

export const editTripFormSchema = z
  .object({
    driver_uuid: z.guid().nullable(),
    secondary_driver_uuid: z.guid().nullable(),
    truck_uuid: z.guid().nullable(),
    trailer_uuid: z.guid().nullable(),
    loaded_miles: milesString("loaded miles"),
    deadhead_miles: milesString("empty miles"),
    /**
     * Per-trip gross for percentage pay. Empty = null server-side, which falls
     * back to the load rate — so blank is meaningful, not missing.
     */
    gross_amount: z
      .string()
      .trim()
      .refine((s) => isValidOptionalNonNegativeNumberString(s), {
        message: "Enter a valid gross amount",
      }),
  })
  // Mirror the crew endpoint's 422 rules so the user sees them before saving.
  .superRefine((values, ctx) => {
    if (values.secondary_driver_uuid && !values.driver_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["secondary_driver_uuid"],
        message: "Secondary driver requires a primary driver",
      });
    }
    if (values.secondary_driver_uuid && values.secondary_driver_uuid === values.driver_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["secondary_driver_uuid"],
        message: "Primary and secondary must be different drivers",
      });
    }
  });

/** Inline-edit form for the Driver info block on the load-details page. */
export type EditTripFormValues = z.infer<typeof editTripFormSchema>;
