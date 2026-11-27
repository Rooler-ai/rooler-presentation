import { z } from "zod";

/** Pay | Charge | Accessory tab of the Payment dialog (Figma 512:23422 / 512:23859). */
export type PaymentKind = "pay" | "charge" | "accessory";

export const paymentFormSchema = z.object({
  driver_uuid: z.string().min(1, "Driver is required"),
  /**
   * Financial-type uuid — the referenced catalogue that replaced the old
   * category enums. Required on create only, and the dialog enforces that
   * itself: an edited line doesn't carry its type back (create-only
   * server-side), so the field is hidden there and stays empty.
   */
  financial_type_uuid: z.string(),
  amount: z
    .string()
    .trim()
    .min(1, "Amount is required")
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a positive number (up to 2 decimals)")
    .refine((value) => Number(value) > 0, "Amount must be greater than zero"),
  note: z.string().trim().max(2000, "Note is too long").optional(),
  /**
   * Accessory only — the driver's cut of `amount`, which is what payroll pays.
   * `amount` is what the accessorial is *worth*; the company can keep part of
   * it. Blank means the driver gets all of it.
   */
  driver_amount: z
    .string()
    .trim()
    .regex(/^\d*(\.\d{1,2})?$/, "Enter a positive number (up to 2 decimals)")
    .optional(),
  /** Accessory only — bill the broker on top of the load rate. */
  adds_to_rate: z.boolean().optional(),
});

export type PaymentFormValues = z.infer<typeof paymentFormSchema>;
