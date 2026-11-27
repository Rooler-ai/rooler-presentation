import { z } from "zod";

import type { CarrierPercentilesUpdate } from "@/shared/api/generated/models";

/** The note the reviewer reads must be 20+ characters (handoff 04, `POST /safety/disputes`). */
export const CHALLENGE_NOTE_MIN_LENGTH = 20;

/**
 * The row's inline "Challenge in DataQs" form: one reason pill (its DataQs
 * `grounds`) and the reviewer's note. The sentences are the server's own, so
 * a message never changes between the client check and a 422.
 */
export const challengeFormSchema = z.object({
  grounds: z.string().min(1, "Choose a reason."),
  note: z
    .string()
    .refine(
      (value) => value.trim().length >= CHALLENGE_NOTE_MIN_LENGTH,
      "Explain what happened in a sentence or two. The reviewer reads this.",
    ),
});

export type ChallengeFormValues = z.infer<typeof challengeFormSchema>;

export const CHALLENGE_FORM_DEFAULTS: ChallengeFormValues = { grounds: "", note: "" };

/** A typed-in percentile: blank (stay on the estimate) or a whole number 0–100. */
const percentileField = z
  .string()
  .refine((raw) => raw.trim() === "" || /^\d{1,3}$/.test(raw.trim()), "Enter a whole number.")
  .refine((raw) => raw.trim() === "" || Number(raw) <= 100, "Enter 0 to 100.");

/**
 * "Enter your percentiles": the snapshot date the FMCSA login shows (not in the
 * future — the server also refuses one older than a monthly cycle) and one
 * 0–100 field per category, blank = keep the estimate. At least one value.
 */
export const ownPercentilesSchema = (today: string) =>
  z
    .object({
      snapshot_date: z
        .string()
        .min(1, "Enter the snapshot date your FMCSA login shows.")
        .refine((day) => !day || day <= today, "The snapshot date can’t be in the future."),
      percentiles: z.record(z.string(), percentileField),
    })
    .refine((values) => Object.values(values.percentiles).some((raw) => raw.trim() !== ""), {
      path: ["percentiles"],
      message: "Enter at least one percentile.",
    });

export interface OwnPercentilesFormValues {
  snapshot_date: string;
  /** category_key → the field's text. */
  percentiles: Record<string, string>;
}

/** Form values → `PUT /carriers/mine/sms/carrier-percentiles` (blank → null). */
export function ownPercentilesRequest(values: OwnPercentilesFormValues): CarrierPercentilesUpdate {
  const percentiles: Record<string, number | null> = {};
  for (const [key, raw] of Object.entries(values.percentiles)) {
    const text = raw.trim();
    percentiles[key] = text === "" ? null : Number(text);
  }
  return { snapshot_date: values.snapshot_date, percentiles };
}
