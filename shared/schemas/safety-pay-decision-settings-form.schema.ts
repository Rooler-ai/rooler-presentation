import { z } from "zod";

/** `pay_decision_due_days` default (handoff safety 12 "Pay decision settings"). */
export const PAY_DECISION_DUE_DEFAULT_DAYS = 7;
/** `driver_notice_auto_close_days` default. */
export const DRIVER_NOTICE_AUTO_CLOSE_DEFAULT_DAYS = 3;
/** `unsafe_driving_review_count` default. */
export const UNSAFE_DRIVING_REVIEW_DEFAULT_COUNT = 3;
/** `unsafe_driving_review_window_days` default. */
export const UNSAFE_DRIVING_REVIEW_DEFAULT_WINDOW_DAYS = 365;

const wholeDaysMessage = "Enter a whole number of at least 1.";
const wholeCountMessage = "Enter a whole number of at least 1.";

/**
 * A dollar rate as the backend keeps it (`minimum_wage_federal`,
 * `minimum_wage_by_state` values): digits with an optional 1–2 decimal
 * places. The backend's own pattern is looser (`^(?!^[-+.]*$)[+-]?0*\d*\.?\d*$`);
 * this is tighter UX, not a replication of its validation.
 */
export const payDecisionWageRateSchema = z
  .string()
  .trim()
  .min(1, "Enter an hourly rate.")
  .regex(/^\d+(\.\d{1,2})?$/, "Enter a dollar amount, like 7.25.");

/**
 * One row of the minimum-wage-by-state table. The backend is the one that
 * knows a two-letter state code ("'Illinois' isn't a two-letter state
 * code."), so `state` only asks for *something* — its 422 message lands on
 * the form instead of a field here.
 */
export const payDecisionWageStateRowSchema = z.object({
  state: z.string().trim().min(1, "Enter a state."),
  rate: payDecisionWageRateSchema,
});

/**
 * Administration › Safety › Pay decisions (`GET/PUT /settings/safety/pay-decisions`,
 * handoff safety 12 §2). `minimum_wage_hours_source` isn't a form field — it's
 * read-only until an ELD duty feed lands. `financialTypes` is keyed by the
 * fixed `kind:category` slots the backend lists
 * (`PAY_DECISION_FINANCIAL_TYPE_SLOTS`); a value is a financial-type uuid or
 * `null` (Rooler's default). A state may appear only once in the wage table.
 */
export const safetyPayDecisionSettingsFormSchema = z
  .object({
    payDecisionDueDays: z
      .number({ error: wholeDaysMessage })
      .int(wholeDaysMessage)
      .min(1, wholeDaysMessage),
    driverNoticeAutoCloseDays: z
      .number({ error: wholeDaysMessage })
      .int(wholeDaysMessage)
      .min(1, wholeDaysMessage),
    minimumWageCheck: z.boolean(),
    minimumWageFederal: payDecisionWageRateSchema,
    minimumWageByState: z.array(payDecisionWageStateRowSchema),
    unsafeDrivingReviewCount: z
      .number({ error: wholeCountMessage })
      .int(wholeCountMessage)
      .min(1, wholeCountMessage),
    unsafeDrivingReviewWindowDays: z
      .number({ error: wholeDaysMessage })
      .int(wholeDaysMessage)
      .min(1, wholeDaysMessage),
    financialTypes: z.record(z.string(), z.string().nullable()),
  })
  .superRefine((values, ctx) => {
    // The table saves as `{state: rate}`: a state listed twice would silently keep
    // one row's rate, so each repeat is flagged on its own state cell instead.
    const seen = new Set<string>();
    values.minimumWageByState.forEach((row, index) => {
      const state = row.state.trim().toUpperCase();
      if (!state) return;
      if (seen.has(state)) {
        ctx.addIssue({
          code: "custom",
          path: ["minimumWageByState", index, "state"],
          message: `${state} is already in the table — keep one rate per state.`,
        });
        return;
      }
      seen.add(state);
    });
  });

export type SafetyPayDecisionSettingsFormValues = z.infer<
  typeof safetyPayDecisionSettingsFormSchema
>;
export type PayDecisionWageStateRow = z.infer<typeof payDecisionWageStateRowSchema>;
