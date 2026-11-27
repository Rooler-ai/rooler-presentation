import { z } from "zod";

import { phoneSchema } from "@/shared/schemas";

import { lineOwnerSchema, lineOwnerToRequest } from "./line-owner";
import type { ImportTwilioNumberRequest } from "./types";

export const importTwilioNumberSchema = z.object({
  number: phoneSchema,
  twilio_account_sid: z.string().trim().min(10, "Account SID is required").max(64),
  twilio_auth_token: z.string().trim().min(10, "Auth token is required").max(255),
  name: z.string().trim().max(255).default(""),
  set_default: z.boolean().default(false),
  /** "Owned by": `""` = the organization, else one company (`CompanyField`). */
  company_uuid: lineOwnerSchema,
});

export type ImportTwilioNumberFormValues = z.infer<typeof importTwilioNumberSchema>;

export function importTwilioNumberDefaults(): ImportTwilioNumberFormValues {
  return {
    number: "",
    twilio_account_sid: "",
    twilio_auth_token: "",
    name: "",
    set_default: false,
    company_uuid: "",
  };
}

export function importTwilioNumberToRequest(
  v: ImportTwilioNumberFormValues,
): ImportTwilioNumberRequest {
  return {
    number: v.number,
    twilio_account_sid: v.twilio_account_sid.trim(),
    twilio_auth_token: v.twilio_auth_token.trim(),
    name: v.name.trim() || null,
    set_default: v.set_default,
    company_uuid: lineOwnerToRequest(v.company_uuid),
  };
}
