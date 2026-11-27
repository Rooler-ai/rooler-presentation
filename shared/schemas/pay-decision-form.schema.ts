import { z } from "zod";

/**
 * Safety › Pay decisions (handoff 11, "2. Pay decisions"): the forms behind
 * Approve, Waive, Reopen and Reverse. The messages follow the backend's own
 * (`POST /safety/pay-decisions/{uuid}/…`), so the form and the server say the
 * same thing.
 */

/** Every reason the backend keeps is 10+ characters. */
export const PAY_DECISION_REASON_MIN = 10;
export const PAY_DECISION_REASON_MAX = 2000;
export const PAY_DECISION_INSTALLMENTS_MIN = 2;
export const PAY_DECISION_INSTALLMENTS_MAX = 12;

export const PAY_DECISION_APPROVE_MODES = ["one_time", "installments"] as const;
/** Who bears a charge with a preselected vendor (handoff 12 §4): keep the business, or switch to the driver. */
export const PAY_DECISION_APPROVE_BEARERS = ["vendor", "driver"] as const;

const reasonText = z
  .string()
  .trim()
  .max(PAY_DECISION_REASON_MAX, `Keep the reason to ${PAY_DECISION_REASON_MAX} characters.`);

/** A positive amount with at most two decimals. */
const isPositiveAmount = (value: string): boolean => {
  const text = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return false;
  return Number(text) > 0;
};

/**
 * "Approve" — the computed amount, or another one with a reason; one deduction
 * or 2–12 installments; optionally the owner-operator's business (vendor)
 * bears it instead of the driver. `bearer`, `lease_lists_charge` and
 * `minimum_wage_reason` answer handoff 12 §4's new checks: the first switches
 * a preselected vendor back to the driver, the other two only go out once the
 * matching 409 prompt has been answered (`isLeaseListConflict` /
 * `isMinimumWageConflict` in `pay-decision-format.ts`).
 */
export const payDecisionApproveFormSchema = z
  .object({
    amount_choice: z.enum(["computed", "other"]),
    amount: z.string(),
    reason: reasonText,
    mode: z.enum(PAY_DECISION_APPROVE_MODES),
    /** A whole number as typed; checked only for installments. */
    total_installments: z.string(),
    /** `null` = no OTHER business than the one preselected (if any). */
    vendor_uuid: z.string().nullable(),
    /** Only meaningful when the decision has a preselected vendor. */
    bearer: z.enum(PAY_DECISION_APPROVE_BEARERS).default("vendor"),
    lease_lists_charge: z.boolean().default(false),
    /** 10+ characters once the minimum-wage 409 asks for one; blank otherwise. */
    minimum_wage_reason: z.string().default(""),
  })
  .superRefine((values, ctx) => {
    if (values.amount_choice === "other") {
      if (!isPositiveAmount(values.amount)) {
        ctx.addIssue({ code: "custom", path: ["amount"], message: "Enter a positive amount." });
      }
      if (values.reason.length < PAY_DECISION_REASON_MIN) {
        ctx.addIssue({
          code: "custom",
          path: ["reason"],
          message: "Say why the amount is different in at least 10 characters.",
        });
      }
    }
    if (values.mode === "installments") {
      const text = values.total_installments.trim();
      const count = Number(text);
      if (
        !/^\d+$/.test(text) ||
        count < PAY_DECISION_INSTALLMENTS_MIN ||
        count > PAY_DECISION_INSTALLMENTS_MAX
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["total_installments"],
          message: `Split it into ${PAY_DECISION_INSTALLMENTS_MIN} to ${PAY_DECISION_INSTALLMENTS_MAX} installments.`,
        });
      }
    }
  });

export type PayDecisionApproveFormValues = z.infer<typeof payDecisionApproveFormSchema>;

/** "Waive" / "Reopen" — a reason of 10+ characters, kept on the record. */
export const payDecisionReasonFormSchema = z.object({
  reason: reasonText.min(PAY_DECISION_REASON_MIN, "Say why in at least 10 characters."),
});

export type PayDecisionReasonFormValues = z.infer<typeof payDecisionReasonFormSchema>;

/** "Reverse" — blank amount = everything not reversed yet; a reason of 10+ characters. */
export const payDecisionReverseFormSchema = z.object({
  amount: z.string().refine((value) => value.trim() === "" || isPositiveAmount(value), {
    message: "Enter a positive amount, or leave it blank to reverse all of it.",
  }),
  reason: reasonText.min(PAY_DECISION_REASON_MIN, "Say why in at least 10 characters."),
});

export type PayDecisionReverseFormValues = z.infer<typeof payDecisionReverseFormSchema>;
