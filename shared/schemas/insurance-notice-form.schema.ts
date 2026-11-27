import { z } from "zod";

/**
 * Fleet insurance unit notices (`docs/guides/fleet/05-insurance-notices-and-reports.md`):
 * "Send to the insurer" (`POST …/notices/{uuid}/send` — extra recipients + a
 * note), "I told the insurer" (`POST …/told` — how, when, a note; it only
 * moves the notice to waiting, never confirms) and "Cancel" (`POST …/cancel`
 * — a reason).
 */

export const INSURANCE_NOTICE_NOTE_MAX = 2000;
export const INSURANCE_NOTICE_RECIPIENTS_MAX = 20;

const isEmail = (value: string) => z.email().safeParse(value).success;

/** Commas, semicolons, spaces or new lines between addresses. */
const splitRecipients = (raw: string): string[] =>
  raw
    .split(/[\s,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);

const noteField = z
  .string()
  .trim()
  .max(INSURANCE_NOTICE_NOTE_MAX, `Keep it to ${INSURANCE_NOTICE_NOTE_MAX} characters.`);

/** Blank `to` = the coverage's notice contact (else its claims email). */
export const insuranceNoticeSendFormSchema = z.object({
  to: z
    .string()
    .trim()
    .refine(
      (value) => splitRecipients(value).every(isEmail),
      "Enter valid email addresses, separated by commas.",
    )
    .refine(
      (value) => splitRecipients(value).length <= INSURANCE_NOTICE_RECIPIENTS_MAX,
      `Add at most ${INSURANCE_NOTICE_RECIPIENTS_MAX} recipients.`,
    ),
  note: noteField,
});

export type InsuranceNoticeSendFormValues = z.infer<typeof insuranceNoticeSendFormSchema>;

/** `told_on` is a `yyyy-mm-dd` day, not after `max_date` (today, carried in the form). */
export const insuranceNoticeToldFormSchema = z
  .object({
    how: z.enum(["", "email", "phone", "portal"]),
    told_on: z.string().trim().min(1, "Choose the day you told the insurer."),
    max_date: z.string(),
    note: noteField,
  })
  .superRefine((values, ctx) => {
    if (values.how === "") {
      ctx.addIssue({ code: "custom", path: ["how"], message: "Choose how you told the insurer." });
    }
    if (values.told_on && values.max_date && values.told_on > values.max_date) {
      ctx.addIssue({
        code: "custom",
        path: ["told_on"],
        message: "The day can't be in the future.",
      });
    }
  });

export type InsuranceNoticeToldFormValues = z.infer<typeof insuranceNoticeToldFormSchema>;

export const insuranceNoticeCancelFormSchema = z.object({
  reason: noteField,
});

export type InsuranceNoticeCancelFormValues = z.infer<typeof insuranceNoticeCancelFormSchema>;
