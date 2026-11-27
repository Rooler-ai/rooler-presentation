import { z } from "zod";

import { toIsoDate } from "@/shared/lib/format";

/**
 * The latest day a review can be about: the earlier of the viewer's today and
 * UTC's today. The backend refuses days after its UTC date, so east of UTC just
 * after midnight the viewer's today would 422; west of UTC in the evening its
 * default would land on tomorrow. Always sent, so the stored day is the one shown.
 */
export const latestReviewDay = (now: Date = new Date()): string => {
  const local = toIsoDate(now);
  const utc = now.toISOString().slice(0, 10);
  return local < utc ? local : utc;
};

/**
 * "Add review" on a driver (`POST /drivers/{uuid}/reviews`, scores handoff
 * "Driver reviews"): 1–5 stars, an optional note, the day it's about (empty =
 * today, the backend's default). The day can't be in the future — the
 * backend's own rule, said before the round trip.
 */
export const driverReviewFormSchema = z.object({
  /** 0 until a star is picked. */
  score: z.number().int().min(1, "Pick 1 to 5 stars.").max(5, "Pick 1 to 5 stars."),
  note: z.string().max(2000, "Keep it to 2,000 characters."),
  /** `yyyy-mm-dd`; `""` = today. */
  reviewed_on: z
    .string()
    .refine(
      (value) => value === "" || value <= latestReviewDay(),
      "The date can't be in the future.",
    ),
});

export type DriverReviewFormValues = z.infer<typeof driverReviewFormSchema>;

export const DRIVER_REVIEW_FORM_DEFAULTS: DriverReviewFormValues = {
  score: 0,
  note: "",
  reviewed_on: "",
};
