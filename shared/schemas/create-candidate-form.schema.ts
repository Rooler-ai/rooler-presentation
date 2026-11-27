import { z } from "zod";

import { IntakePosition, SendLink } from "@/shared/api/generated/models";

import { companyUuidSchema } from "@/shared/tenancy";

import { phoneSchema } from "./phone";

const zipSchema = z
  .string()
  .trim()
  .regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code")
  .optional()
  .or(z.literal(""));

/**
 * "Add candidate" (2026-11-06 design) — the fields of `CaseCreate`
 * (`POST /hr/hiring-cases`) the office fills in by hand. Name and mobile
 * number are enough to start; everything else can wait — the driver fills
 * the full application from the link. Everything else on the candidate
 * (city, rating, notes…) is edited on the candidate page the dialog opens.
 */
export const createCandidateFormSchema = z.object({
  /**
   * The company the case is opened in — create, the intake form (the consent
   * words name the carrier) and the duplicate check each need one company.
   * `<CompanyField />` presets it (hidden) under one selected company.
   */
  company_uuid: companyUuidSchema(true),
  firstName: z.string().trim().min(1, "Enter a first name").max(100),
  lastName: z.string().trim().min(1, "Enter a last name").max(100),

  // Contact — the server matches a returning person by email or phone.
  phone: phoneSchema,
  email: z.union([z.string().trim().email("Enter a valid email"), z.literal("")]),

  /** "Not sure yet" is fine; it must be set before Offer. Wins over position_type. */
  position: z.enum(IntakePosition),
  cdlClass: z.string(),
  yearsDriving: z.string(),
  homeZip: zipSchema,

  // uuids; "" = unset
  recruiterUserUuid: z.string(),
  sourceUuid: z.string(),
  /** Lands as a note on the case. */
  note: z.string().max(2000),

  /** The box: checked only if the driver said yes. */
  consentGiven: z.boolean(),
  /** text_and_email | text | email | none — "none" ("Don't send yet") is the default. */
  sendLink: z.enum(SendLink),
});

export type CreateCandidateFormValues = z.infer<typeof createCandidateFormSchema>;
