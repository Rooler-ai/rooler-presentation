import { z } from "zod";

import { ContractType, USState } from "@/shared/api/generated/models";

/** Optional free-text field kept as a trimmed string in the form. */
const optionalString = z
  .string()
  .optional()
  .transform((s) => (s ?? "").trim());

/** Empty (= unset) or one of the enum values — selects start empty when unset. */
const optionalEnum = <T extends Record<string, string>>(e: T) =>
  z
    .string()
    .optional()
    .transform((s) => (s ?? "").trim())
    .refine((s) => s === "" || Object.values(e).includes(s), { message: "Invalid value" });

/**
 * "Edit details" (⋮): the hiring case's own fields. Name, email, phone and date
 * of birth belong to the person and are edited from Main info; rating is set
 * inline there too.
 */
export const candidateUpdateFormSchema = z.object({
  position: optionalString,
  contract_type: optionalEnum(ContractType),
  state: optionalEnum(USState),
  location_city: optionalString,
  experience_years: optionalString,
  comments: optionalString,
});

export type CandidateUpdateFormValues = z.infer<typeof candidateUpdateFormSchema>;
