import { format, parseISO } from "date-fns";
import { z } from "zod";

import type { SopPublishBody } from "@/entities/sop/api/draft-requests"; // Deep: the barrel pulls the UI into vitest graphs.
import type { SopDetail } from "@/entities/sop/model"; // Deep: as above.

/** Today as the date field holds it (`yyyy-MM-dd`, the user's own calendar day). */
export const localToday = (now: Date = new Date()): string => format(now, "yyyy-MM-dd");

/**
 * Version 1 or a later one. A version published for a later date counts: the
 * next publish after a scheduled first version is version 2.
 */
export const isFirstSopVersion = (sop: Pick<SopDetail, "current_version" | "upcoming_version">) =>
  !sop.current_version && !sop.upcoming_version;

export interface PublishSopFormContext {
  /** Version 1: no change summary needed, and it always counts as a material change. */
  isFirstVersion: boolean;
  /** `localToday()` — the earliest date it can take effect. */
  today: string;
}

const SUMMARY_MAX = 2000;

/**
 * The Publish dialog (backend handoff 20, "Publishing"): when it takes effect
 * (empty = now; never in the past), what changed (required from version 2),
 * and whether everyone it applies to must acknowledge again.
 */
export const publishSopFormSchema = ({ isFirstVersion, today }: PublishSopFormContext) =>
  z
    .object({
      effective_from: z.string(),
      change_summary: z.string().max(SUMMARY_MAX, "Keep the summary under 2,000 characters."),
      material_change: z.boolean(),
    })
    .superRefine((values, ctx) => {
      if (values.effective_from && values.effective_from < today) {
        ctx.addIssue({
          code: "custom",
          path: ["effective_from"],
          message: "A version can't take effect in the past. Use today or a later date.",
        });
      }
      if (!isFirstVersion && !values.change_summary.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["change_summary"],
          message: "Say what changed: a change summary is required from version 2.",
        });
      }
    });

export type PublishSopFormValues = z.infer<ReturnType<typeof publishSopFormSchema>>;

export const publishSopFormDefaults = (isFirstVersion: boolean): PublishSopFormValues => ({
  effective_from: "",
  change_summary: "",
  material_change: isFirstVersion,
});

/**
 * The publish body. `effective_from` is a moment: today (or none) is left
 * out — the backend takes "now", while today's midnight would already be in
 * the past — and a later day is sent as that day's local midnight.
 */
export function publishSopFormToBody(
  values: PublishSopFormValues,
  { isFirstVersion, today, language }: PublishSopFormContext & { language: string },
): SopPublishBody {
  const body: SopPublishBody = {
    language,
    material_change: isFirstVersion ? true : values.material_change,
  };
  if (values.effective_from && values.effective_from > today) {
    body.effective_from = parseISO(values.effective_from).toISOString();
  }
  const summary = values.change_summary.trim();
  if (summary) body.change_summary = summary;
  return body;
}
