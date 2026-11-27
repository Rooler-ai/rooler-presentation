import { z } from "zod";

/**
 * Settings › Hiring pipeline › Background check — the screening agency dialog
 * (`ScreeningAgencyFields`, `PUT /hr/hiring/settings/screening-agencies`). Limits
 * mirror the backend; optional text fields hold `""` in the form and are sent as `null`.
 */
export const screeningAgencyFormSchema = z.object({
  name: z.string().trim().min(2, "Enter the agency name.").max(255, "Keep it to 255 characters."),
  address: z.string().trim().max(500, "Keep it to 500 characters."),
  phone: z.string().trim().max(30, "Keep it to 30 characters."),
  website: z.string().trim().max(255, "Keep it to 255 characters."),
});

export type ScreeningAgencyFormValues = z.infer<typeof screeningAgencyFormSchema>;
