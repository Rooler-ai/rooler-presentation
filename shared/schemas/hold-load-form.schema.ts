import { z } from "zod";

export const holdLoadFormSchema = z.object({
  /** Free text — the backend clears it automatically when the hold is lifted. */
  hold_reason: z.string().trim().min(1, "Enter a reason"),
  /**
   * Freezes the load and its stops against ALL edits until the hold is lifted.
   * Off by default: a load is usually parked *in order to* fix it, and locking
   * would block the very edits the hold exists to allow.
   */
  should_lock: z.boolean(),
});

/** "Mark as holding" dialog — maps onto `UpdateLoadRequest` with `on_hold: true`. */
export type HoldLoadFormValues = z.infer<typeof holdLoadFormSchema>;
