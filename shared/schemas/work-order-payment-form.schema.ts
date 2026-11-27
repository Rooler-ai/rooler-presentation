import { z } from "zod";

/**
 * A payment to the repair shop on a work order (`WorkOrderPaymentCreate` /
 * `…Update`, BAC-522). The backend's only rule is `amount > 0`: any date is
 * accepted (a deposit before the work), and overpaying is allowed. `method` is
 * the actual way it was paid (the work order's `payment_type` is the planned
 * one); `paid_to_uuid` empty = the work order's vendor. The receipt is a file,
 * outside the form values.
 */
export const workOrderPaymentFormSchema = z.object({
  amount: z.string().refine((s) => s.trim() !== "" && !Number.isNaN(Number(s)) && Number(s) > 0, {
    message: "Enter an amount above 0",
  }),
  paid_on: z.string().min(1, "Pick the date it was paid"),
  method: z.string(),
  reference: z.string().max(255, "Keep the reference under 255 characters"),
  paid_to_uuid: z.union([z.guid(), z.literal("")]).nullable(),
  note: z.string(),
});

export type WorkOrderPaymentFormValues = z.infer<typeof workOrderPaymentFormSchema>;
