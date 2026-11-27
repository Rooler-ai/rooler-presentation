import type { DriverReviewCreate } from "@/shared/api/generated/models";
import { httpStatusOf } from "@/shared/lib";
import { formatDate } from "@/shared/lib/format";
import {
  latestReviewDay,
  type DriverReviewFormValues,
} from "@/shared/schemas/driver-review-form.schema";

/**
 * The form → `DriverReviewCreate`: a blank note is left out; an empty day is
 * sent as `latestReviewDay()`, never left to the backend's UTC default.
 */
export const toDriverReviewCreate = (values: DriverReviewFormValues): DriverReviewCreate => {
  const note = values.note.trim();
  return {
    score: values.score,
    ...(note ? { note } : {}),
    reviewed_on: values.reviewed_on || latestReviewDay(),
  };
};

/**
 * The 409 "this author already reviewed this driver that day" in our words;
 * null for any other failure. `reviewedOn` is the day sent (`""` = today);
 * `today` is the viewer's today as `yyyy-mm-dd`.
 */
export const driverReviewConflictMessage = (
  error: unknown,
  reviewedOn: string,
  today: string,
): string | null => {
  if (httpStatusOf(error) !== 409) return null;
  return !reviewedOn || reviewedOn === today
    ? "You already reviewed this driver today."
    : `You already reviewed this driver for ${formatDate(reviewedOn)}.`;
};

/** The confirm step's summary: "4 out of 5 stars for Nov 10, 2026" (today when no day is picked). */
export const driverReviewSummary = (values: DriverReviewFormValues): string =>
  `${values.score} out of 5 stars for ${values.reviewed_on ? formatDate(values.reviewed_on) : "today"}`;
