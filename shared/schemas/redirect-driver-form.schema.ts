import { z } from "zod";

export const redirectDriverFormSchema = z.object({
  /** Goes to the driver and onto the released trip's record. */
  reason: z.string().trim().min(3, "Enter at least 3 characters").max(500),
  /**
   * Required once a pickup on the current load is already completed — the
   * freight is physically on the trailer, so redirecting means somebody has
   * to drop it. Off by default so that decision stays deliberate.
   */
  force_after_pickup: z.boolean(),
});

/** "Redirect driver" dialog — maps onto `DriverRedirectRequest`. */
export type RedirectDriverFormValues = z.infer<typeof redirectDriverFormSchema>;
