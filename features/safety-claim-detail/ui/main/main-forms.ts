import { z } from "zod";

import { todayIso } from "../../lib/dates";

/** The day after `now`, YYYY-MM-DD — the first a suit deadline may be. */
export const tomorrowIso = (now: Date = new Date()): string =>
  todayIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));

/**
 * Main › Deadlines › "Enter the date" (S17.6, FRONTEND-320 #28): the suit
 * deadline counsel gives (Rooler doesn't compute it), after today.
 */
export const suitDeadlineFormSchema = z.object({
  suit_deadline: z
    .string()
    .min(1, "Choose the date counsel gave you.")
    .refine((day) => day > todayIso(), { message: "Choose a date after today." }),
});
export type SuitDeadlineFormValues = z.input<typeof suitDeadlineFormSchema>;

/** The latest expiry a certificate can have: two years after the exam (49 CFR 391.45). */
const twoYearsAfter = (day: string): string => {
  const [y, m, d] = day.split("-").map(Number);
  return `${String((y ?? 0) + 2).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

/**
 * Back to driving › "Record the new certificate" (S17.9, handoff 37): the
 * examiner, their National Registry number, the exam and expiry dates, a note.
 * The file is checked by the dialog. Same rules and words as the backend's 422s.
 */
export const medicalCertificateSchema = z
  .object({
    examiner_name: z
      .string()
      .trim()
      .min(1, "Enter the medical examiner’s name.")
      .max(200, "Keep the name under 200 characters."),
    registry_number: z
      .string()
      .trim()
      .min(1, "Enter the examiner’s National Registry number.")
      .max(40, "Keep the number under 40 characters."),
    examined_on: z
      .string()
      .min(1, "Enter the exam date.")
      .refine((day) => day <= todayIso(), { message: "The exam date can’t be in the future." }),
    expires_on: z.string().min(1, "Enter the expiry date."),
    note: z.string().max(1000, "Keep the note under 1,000 characters."),
  })
  .superRefine((v, ctx) => {
    if (!v.expires_on) return;
    const issue = (message: string) =>
      ctx.addIssue({ code: "custom", path: ["expires_on"], message });
    if (v.expires_on < todayIso())
      issue("This certificate has already expired. Upload the current one.");
    else if (v.examined_on && v.expires_on <= v.examined_on)
      issue("The expiry date has to be after the exam date.");
    else if (v.examined_on && v.expires_on > twoYearsAfter(v.examined_on))
      issue("A medical certificate is good for at most 2 years from the exam (49 CFR 391.45).");
  });
export type MedicalCertificateValues = z.input<typeof medicalCertificateSchema>;
