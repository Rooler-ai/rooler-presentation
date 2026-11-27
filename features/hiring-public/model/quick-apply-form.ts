import { z } from "zod";

import { QUICK_APPLY_ENDORSEMENTS_MAX, phoneSchema } from "@/shared/schemas";
import { CdlClass, IntakePosition, YearsDriving } from "@/shared/api/generated/models";
import type { PublicApplyCreate, PublicLandingRead } from "@/shared/api/generated/models";

/** "The job you want" — order matches the backend's `positions` list when it sends one. */
export const QUICK_APPLY_POSITION_FALLBACK: { value: string; label: string }[] = [
  { value: IntakePosition.company_driver, label: "Company driver" },
  { value: IntakePosition.owner_operator, label: "Owner-operator" },
  { value: IntakePosition.lease_operator, label: "Lease purchase" },
  { value: IntakePosition.not_sure, label: "Not sure yet" },
];

export const QUICK_APPLY_CDL_OPTIONS: {
  value: (typeof CdlClass)[keyof typeof CdlClass];
  label: string;
}[] = [
  { value: CdlClass.A, label: "Class A" },
  { value: CdlClass.B, label: "Class B" },
  { value: CdlClass.none, label: "No CDL yet" },
];

export const QUICK_APPLY_YEARS_OPTIONS: {
  value: (typeof YearsDriving)[keyof typeof YearsDriving];
  label: string;
}[] = [
  { value: YearsDriving.under_1, label: "Under 1" },
  { value: YearsDriving["1_2"], label: "1–2" },
  { value: YearsDriving["3_5"], label: "3–5" },
  { value: YearsDriving["5_plus"], label: "5+" },
];

const zipSchema = z
  .string()
  .trim()
  .regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code")
  .optional()
  .or(z.literal(""));

export const quickApplyFormSchema = z.object({
  firstName: z.string().trim().min(1, "Enter a first name").max(100),
  lastName: z.string().trim().min(1, "Enter a last name").max(100),
  phone: phoneSchema,
  email: z.union([z.string().trim().email("Enter a valid email"), z.literal("")]).optional(),
  homeZip: zipSchema,
  position: z.string().optional(),
  cdlClass: z.string().optional(),
  yearsDriving: z.string().optional(),
  endorsements: z.array(z.string()).max(QUICK_APPLY_ENDORSEMENTS_MAX),
  consent: z.boolean(),
});

export type QuickApplyFormValues = z.infer<typeof quickApplyFormSchema>;

export const quickApplyDefaultValues = (presetPosition?: string | null): QuickApplyFormValues => ({
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  homeZip: "",
  position: presetPosition && isIntakePosition(presetPosition) ? presetPosition : undefined,
  cdlClass: undefined,
  yearsDriving: undefined,
  endorsements: [],
  consent: false,
});

/** "No CDL yet" — the endorsements question is not asked (and not sent). */
export const hasNoCdl = (cdlClass: string | undefined): boolean => cdlClass === CdlClass.none;

/**
 * The endorsement letters the form offers: the landing's, when it lists the
 * `endorsements` field (a landing without `fields` is an older backend — offer them).
 */
export const offeredEndorsements = (
  landing: Pick<PublicLandingRead, "fields" | "endorsements">,
): string[] => {
  const letters = landing.endorsements ?? [];
  if (letters.length === 0) return [];
  const fields = landing.fields;
  if (fields && fields.length > 0 && !fields.some((field) => field.key === "endorsements")) {
    return [];
  }
  return letters;
};

const isIntakePosition = (value: string): boolean =>
  (Object.values(IntakePosition) as string[]).includes(value);

export function toApplyCreate(
  values: QuickApplyFormValues,
  landing: Pick<PublicLandingRead, "lead_uuid" | "consent_version">,
): PublicApplyCreate {
  const endorsements = hasNoCdl(values.cdlClass) ? [] : values.endorsements;
  return {
    first_name: values.firstName.trim(),
    last_name: values.lastName.trim(),
    phone: values.phone,
    email: values.email ? values.email.trim() : null,
    home_zip: values.homeZip ? values.homeZip.trim() : null,
    position: values.position as PublicApplyCreate["position"],
    cdl_class: values.cdlClass as PublicApplyCreate["cdl_class"],
    years_driving: values.yearsDriving as PublicApplyCreate["years_driving"],
    ...(endorsements.length > 0 ? { endorsements } : {}),
    consent: values.consent,
    consent_version: landing.consent_version,
    page_version: "apply-web-2026.11",
    lead_uuid: landing.lead_uuid,
  };
}
