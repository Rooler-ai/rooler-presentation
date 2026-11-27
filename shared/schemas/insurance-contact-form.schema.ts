import { z } from "zod";

/**
 * Settings › Hiring pipeline › Insurance notification — the Add / Edit contact
 * dialog (docs/guides/hr/11-settings-pipeline.md "Insurance contact"). Messages
 * use the backend's words. Optional text fields hold `""` in the form and are
 * sent as `null`.
 */

export const INSURANCE_CONTACT_COVERAGES = [
  "auto_liability",
  "physical_damage",
  "cargo",
  "occupational_accident",
  "workers_comp",
  "general_liability",
] as const;

export const INSURANCE_CONTACT_NOTICES = ["hire", "leave"] as const;

const TEXT_MAX = 255;

export const insuranceContactFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter the agent’s name.")
    .max(TEXT_MAX, `Keep it to ${TEXT_MAX} characters.`),
  email: z
    .string()
    .trim()
    .min(1, "Enter a valid email, like name@agency.com.")
    .pipe(z.email("Enter a valid email, like name@agency.com.")),
  company_name: z
    .string()
    .trim()
    .min(1, "Enter the insurance company.")
    .max(TEXT_MAX, `Keep it to ${TEXT_MAX} characters.`),
  policy_number: z.string().trim(),
  phone: z.string().trim(),
  coverage: z.array(z.enum(INSURANCE_CONTACT_COVERAGES)).min(1, "Pick at least one."),
  notices: z.array(z.enum(INSURANCE_CONTACT_NOTICES)).min(1, "Pick at least one."),
  notes: z.string().trim(),
});

export type InsuranceContactFormValues = z.infer<typeof insuranceContactFormSchema>;
export type InsuranceContactCoverageValue = (typeof INSURANCE_CONTACT_COVERAGES)[number];
export type InsuranceContactNoticeValue = (typeof INSURANCE_CONTACT_NOTICES)[number];
