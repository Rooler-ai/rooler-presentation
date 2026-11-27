import { z } from "zod";

/**
 * Settings › Hiring forms › Quick apply (`QuickApplyFormSave`, per company) and the
 * CDL endorsements the public Quick apply form offers. Limits and messages are the
 * backend's (`merge_quick_apply`).
 */

/** The positions a company can offer on the public page, in the order they are saved. */
export const QUICK_APPLY_PUBLIC_POSITIONS = [
  "company_driver",
  "owner_operator",
  "lease_operator",
  "not_sure",
] as const;

export type QuickApplyPublicPosition = (typeof QUICK_APPLY_PUBLIC_POSITIONS)[number];

export const QUICK_APPLY_POSITION_LABELS: Record<QuickApplyPublicPosition, string> = {
  company_driver: "Company driver",
  owner_operator: "Owner-operator",
  lease_operator: "Lease purchase",
  not_sure: "Not sure yet",
};

export const QUICK_APPLY_RECRUITER_WORDS_MIN = 20;
export const QUICK_APPLY_RECRUITER_WORDS_MAX = 2000;
export const QUICK_APPLY_TEXT_MAX = 480;

export const quickApplySettingsFormSchema = z.object({
  public_positions: z
    .array(z.enum(QUICK_APPLY_PUBLIC_POSITIONS))
    .min(1, "Offer at least one position on the public page"),
  recruiter_words: z
    .string()
    .trim()
    .min(
      QUICK_APPLY_RECRUITER_WORDS_MIN,
      "The recruiter's words are too short to say what the driver agreed to",
    )
    .max(
      QUICK_APPLY_RECRUITER_WORDS_MAX,
      `Write the recruiter words (up to ${QUICK_APPLY_RECRUITER_WORDS_MAX} characters)`,
    ),
  yes_text: z
    .string()
    .trim()
    .min(1, `Write the yes text (up to ${QUICK_APPLY_TEXT_MAX} characters)`)
    .max(QUICK_APPLY_TEXT_MAX, `Write the yes text (up to ${QUICK_APPLY_TEXT_MAX} characters)`),
  stop_confirmation_text: z
    .string()
    .trim()
    .min(1, `Write the stop confirmation text (up to ${QUICK_APPLY_TEXT_MAX} characters)`)
    .max(
      QUICK_APPLY_TEXT_MAX,
      `Write the stop confirmation text (up to ${QUICK_APPLY_TEXT_MAX} characters)`,
    ),
});

export type QuickApplySettingsFormValues = z.infer<typeof quickApplySettingsFormSchema>;

/**
 * CDL endorsement letters with the names the application form gives them (backend
 * `applications_form.py`, the license's "Endorsements" chips). Unknown letters show as-is.
 */
export const CDL_ENDORSEMENT_LABELS: Record<string, string> = {
  H: "H · Hazmat",
  N: "N · Tank",
  P: "P · Passenger",
  S: "S · School bus",
  T: "T · Doubles and triples",
  X: "X · Tank and hazmat",
};

export const cdlEndorsementLabel = (letter: string): string =>
  CDL_ENDORSEMENT_LABELS[letter] ?? letter;

/** Backend `PublicApplyCreate.endorsements` (max 6). */
export const QUICK_APPLY_ENDORSEMENTS_MAX = 6;
