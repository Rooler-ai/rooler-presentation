import { z } from "zod";

/**
 * Settings › Hiring forms › Consent forms — the consent document editor
 * (docs/guides/hr/03-consents.md, `ConsentTemplatePublish`). Publishing saves a new
 * version; packets already sent keep the version they were sent with. `ack_label`
 * `""` = keep the current checkbox text (sent as `null`).
 */

export const CONSENT_TEMPLATE_TITLE_MAX = 255;

export const consentTemplateFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter the document title.")
    .max(CONSENT_TEMPLATE_TITLE_MAX, "Keep the title to 255 characters."),
  body: z.string().refine((value) => value.trim().length > 0, "Enter the document text."),
  ack_label: z.string().trim().max(255, "Keep the checkbox text to 255 characters."),
});

export type ConsentTemplateFormValues = z.infer<typeof consentTemplateFormSchema>;
