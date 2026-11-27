import { z } from "zod";

/**
 * Safety › License holds › CDL disqualifications (handoff safety 14 §3): the
 * state's decision on a likely disqualification (`POST …/{uuid}/confirm`), the
 * same body for one Rooler had no likely row for (`POST
 * /safety/drivers/{driver_uuid}/cdl-disqualifications`, with the driver), and
 * clearing a likely one (`POST …/{uuid}/clear`, a reason of 3+ characters), and
 * releasing a likely one's dispatch hold (`POST …/{uuid}/release-hold`, a
 * reason of 10+ characters; the row stays likely). A decision "for life"
 * (`lifetime`) has no last day.
 * Values are strings as typed; the payload builders live in
 * `features/safety-license-holds/lib/license-hold-payloads.ts`.
 */

/** Where the state's decision was read (`DisqualificationConfirm.confirmed_by`). */
export const CDL_DISQUALIFICATION_SOURCES = ["mvr", "state_notice"] as const;

export const CDL_DISQUALIFICATION_CLEAR_MIN = 3;
export const CDL_DISQUALIFICATION_CLEAR_MAX = 2000;
export const CDL_DISQUALIFICATION_RELEASE_MIN = 10;
export const CDL_DISQUALIFICATION_RELEASE_MAX = 2000;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const dateField = (message: string) =>
  z.string().refine((value) => ISO_DATE.test(value), { message });

const decisionShape = {
  confirmed_by: z.enum(CDL_DISQUALIFICATION_SOURCES, {
    message: "Pick where the decision is from.",
  }),
  from_on: dateField("Pick the first day."),
  /** `""` while "For life" is on — the backend wants no last day then. */
  to_on: z.string(),
  /** The state disqualified for life. */
  lifetime: z.boolean(),
  /** Record only: for life with no reinstatement (49 CFR 383.51(a)(6)). */
  no_reinstatement: z.boolean(),
  state: z.string(),
  evidence_file_uuid: z.string(),
};

const endsAfterStart = (
  values: { from_on: string; to_on: string; lifetime: boolean },
  ctx: z.RefinementCtx,
) => {
  if (values.lifetime) return;
  if (!ISO_DATE.test(values.to_on)) {
    ctx.addIssue({
      code: "custom",
      path: ["to_on"],
      message: "Pick the last day (or mark it for life).",
    });
    return;
  }
  if (
    ISO_DATE.test(values.from_on) &&
    ISO_DATE.test(values.to_on) &&
    values.to_on < values.from_on
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["to_on"],
      message: "The last day comes after the first.",
    });
  }
};

/** "Record the state's decision" on a likely disqualification. */
export const cdlDisqualificationConfirmFormSchema = z
  .object(decisionShape)
  .superRefine(endsAfterStart);

export type CdlDisqualificationConfirmFormValues = z.infer<
  typeof cdlDisqualificationConfirmFormSchema
>;

/** "Record a disqualification" — the same decision, for a driver picked first. */
export const cdlDisqualificationRecordFormSchema = z
  .object({ ...decisionShape, driver_uuid: z.string().trim().min(1, "Pick the driver.") })
  .superRefine(endsAfterStart);

export type CdlDisqualificationRecordFormValues = z.infer<
  typeof cdlDisqualificationRecordFormSchema
>;

/** "Clear it" — why the likely disqualification doesn't stand. */
export const cdlDisqualificationClearFormSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(CDL_DISQUALIFICATION_CLEAR_MIN, "Say why in at least 3 characters.")
    .max(
      CDL_DISQUALIFICATION_CLEAR_MAX,
      `Keep the reason to ${CDL_DISQUALIFICATION_CLEAR_MAX} characters.`,
    ),
});

export type CdlDisqualificationClearFormValues = z.infer<typeof cdlDisqualificationClearFormSchema>;

/** "Release the hold" — why dispatch can go on while the likely row waits for the MVR. */
export const cdlDisqualificationReleaseFormSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(CDL_DISQUALIFICATION_RELEASE_MIN, "Say why in at least 10 characters.")
    .max(
      CDL_DISQUALIFICATION_RELEASE_MAX,
      `Keep the reason to ${CDL_DISQUALIFICATION_RELEASE_MAX} characters.`,
    ),
});

export type CdlDisqualificationReleaseFormValues = z.infer<
  typeof cdlDisqualificationReleaseFormSchema
>;
