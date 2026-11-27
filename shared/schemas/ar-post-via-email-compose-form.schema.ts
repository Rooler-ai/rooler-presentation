import { z } from "zod";

const emailListSchema = z.array(z.string().email("Enter valid email addresses"));

export const arPostViaEmailComposeFormSchema = z.object({
  grantUuid: z.string().min(1, "Select a sender"),
  to: emailListSchema.min(1, "Enter at least one valid email address"),
  cc: emailListSchema,
  subject: z.string().trim().min(1, "Subject is required"),
  body: z.string().trim().min(1, "Message is required"),
});

export type ArPostViaEmailFormValues = z.infer<typeof arPostViaEmailComposeFormSchema>;
