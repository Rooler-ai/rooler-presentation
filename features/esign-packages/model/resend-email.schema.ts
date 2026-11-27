import { z } from "zod";

/**
 * "Resend to new email" (`POST /hr/hiring/signature-packages/{uuid}/resend`
 * `{email}`): the address the new package goes to, prefilled with the
 * driver's `current_email`.
 */
export const resendEmailSchema = z.object({
  email: z.string().trim().min(1, "Enter the new email").email("Enter a valid email"),
});

export type ResendEmailValues = z.infer<typeof resendEmailSchema>;
