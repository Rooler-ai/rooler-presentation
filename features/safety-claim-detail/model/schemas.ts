import { z } from "zod";

import { parseRate } from "@/entities/safety/lib/loss-of-use";
import { todayIso } from "@/entities/safety/lib/dates";
import { formatMoney } from "@/shared/lib/format";

/**
 * The claim page's inline forms. Messages mirror the backend's 422 sentences
 * (handoff 07 "Errors") so a client check and a server answer read the same.
 *
 * Form values are the schemas' *input* types: a select starts on "" ("Choose"),
 * which the refine rejects on save (its predicate would otherwise narrow "" out).
 */

/** "$1,840.00" / "1840" → 1840; NaN when it isn't a number — the entity's rate parser. */
export const parseAmount = parseRate;

/** The amount as the decimal string the API takes. */
export const amountToApi = (value: string): string => String(parseAmount(value));

const AMOUNT_ERROR = "Enter an amount above $0.";
const amountField = z.string().refine((v) => parseAmount(v) > 0, AMOUNT_ERROR);
const optionalText = z.string().optional();

export const paymentOutSchema = z.object({
  counterparty: z.string().trim().min(1, "Enter who was paid."),
  amount: amountField,
  paid_on: z.string().min(1, "Enter the payment date."),
  method: z
    .enum(["ach", "check", "wire", "card", ""])
    .refine((v) => v !== "", "Choose how it was paid."),
  reference: optionalText,
  /** Part 3 S3: not company money, so it's not part of the driver's share. */
  paid_by_our_insurer: z.boolean().default(false),
});
export type PaymentOutValues = z.input<typeof paymentOutSchema>;

export const paymentInSchema = z.object({
  counterparty_kind: z
    .enum(["our_insurer", "other_insurer", "salvage", "other", ""])
    .refine((v) => v !== "", "Choose who paid."),
  counterparty: optionalText,
  amount: amountField,
  paid_on: z.string().min(1, "Enter the date it arrived."),
  reference: optionalText,
});
export type PaymentInValues = z.input<typeof paymentInSchema>;

export const CHARGE_MIN_PAYROLLS = 2;
export const CHARGE_MAX_PAYROLLS = 12;

/**
 * "Charge the driver" ("Send to payroll"). No client cap on the amount: the
 * backend checks it against our cost up to the coverage's deductible and
 * answers a 409 the person can override with a reason (handoff 12 §7).
 */
export const chargeSchema = z
  .object({
    amount: amountField,
    mode: z.enum(["one_time", "installments"]),
    total_installments: z.string(),
    // Optional (handoff 46): left empty, the pay settings' default for the damage share applies.
    financial_type_uuid: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "installments") {
      const n = Number(v.total_installments);
      if (!Number.isInteger(n) || n < CHARGE_MIN_PAYROLLS || n > CHARGE_MAX_PAYROLLS) {
        ctx.addIssue({
          code: "custom",
          path: ["total_installments"],
          message: "Split the charge over 2 to 12 payrolls.",
        });
      }
    }
  });
export type ChargeValues = z.input<typeof chargeSchema>;

/** The hint under the charge form. The next payroll date has no source (G6). */
export const chargeHint = (
  values: Pick<ChargeValues, "amount" | "mode" | "total_installments">,
  driverName: string | null,
): string => {
  const tail = "Check their contract and your state’s wage rules first.";
  const amount = parseAmount(values.amount);
  const n = Number(values.total_installments);
  if (
    values.mode === "installments" &&
    Number.isInteger(n) &&
    n >= CHARGE_MIN_PAYROLLS &&
    n <= CHARGE_MAX_PAYROLLS &&
    amount > 0
  ) {
    return `${n} deductions of ${formatMoney(Math.round((amount / n) * 100) / 100)}, one per payroll. ${tail}`;
  }
  return `Goes to payroll as a deduction for ${driverName ?? "the driver"}. ${tail}`;
};

export const outcomeSchema = z.object({
  result: z
    .enum(["paid_in_full", "partial", "denied", "withdrawn", ""])
    .refine((v) => v !== "", "Choose how the claim ended."),
  terms: optionalText,
  release_signed: z.boolean(),
});
export type OutcomeValues = z.input<typeof outcomeSchema>;

/** A Tasks board card: the column's create form and a task's dialog. */
export const claimTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Give the task a name.")
    .max(255, "Keep the name under 255 characters."),
  note: z.string(),
  due_date: z.string(),
  assignee_uuid: z.string(),
});
export type ClaimTaskValues = z.input<typeof claimTaskSchema>;

export type ComposerKind = "call" | "email" | "note" | "document" | "follow_up";

/**
 * The "Add activity" modal (Figma 5882:94040): a Category select that starts
 * empty, then per kind a file (document), a date (follow-up) and a few words
 * (the rest), plus the optional Name (the entry's title, ≤255 like the backend's).
 */
export const addActivitySchema = z
  .object({
    kind: z.union([z.enum(["call", "email", "note", "document", "follow_up"]), z.literal("")]),
    title: z.string().max(255, "Keep the name under 255 characters."),
    with_party_uuid: z.string(),
    body: z.string(),
    follow_up_on: z.string(),
    has_file: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "") {
      ctx.addIssue({ code: "custom", path: ["kind"], message: "Choose a category." });
      return;
    }
    if (v.kind === "document") {
      if (!v.has_file)
        ctx.addIssue({ code: "custom", path: ["has_file"], message: "Choose a file." });
      return;
    }
    if (v.kind === "follow_up" && !v.follow_up_on) {
      ctx.addIssue({ code: "custom", path: ["follow_up_on"], message: "Choose a date." });
    }
    if (v.body.trim().length < 3) {
      ctx.addIssue({ code: "custom", path: ["body"], message: "Write a few words." });
    }
  });
export type AddActivityValues = z.input<typeof addActivitySchema>;

export const policySchema = z.object({
  kind: z
    .enum([
      "auto_liability",
      "cargo",
      "physical_damage",
      "occupational_accident",
      "workers_comp",
      "other",
      "",
    ])
    .refine((v) => v !== "", "Choose the kind of policy."),
  insurer_name: z.string().trim().min(1, "Enter the insurer’s name."),
  policy_number: optionalText,
  claims_email: optionalText,
  deductible: z
    .string()
    .refine((v) => v.trim() === "" || parseAmount(v) >= 0, "Enter a deductible of $0 or more."),
});
export type PolicyValues = z.input<typeof policySchema>;

export const decisionSchema = z
  .object({
    kind: z.enum(["pay", "decline", "offer", ""]).refine((v) => v !== "", "Choose a decision."),
    at: z.string().min(1, "Enter the decision date."),
    reason: z.string(),
    amount: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "offer" && !(parseAmount(v.amount) > 0)) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: AMOUNT_ERROR });
    }
  });
export type DecisionValues = z.input<typeof decisionSchema>;

/** Main › Deadlines › "Enter the date": the suit deadline counsel gives (Rooler doesn't compute it). */
export const suitDeadlineSchema = z.object({
  suit_deadline: z.string().min(1, "Pick the date."),
});
export type SuitDeadlineValues = z.input<typeof suitDeadlineSchema>;

/* ── Task forms (FRONTEND-320 #7, #15, #19, #20; handoffs 28 and 31) ──────── */

const FUTURE_DATE = "That date is in the future.";
const isFuture = (day: string) => day !== "" && day > todayIso();
/** Empty, or a typed amount of $0 or more. */
const optionalAmount = z
  .string()
  .refine((v) => v.trim() === "" || parseAmount(v) >= 0, "Enter an amount of $0 or more.");

const ESTIMATE_ERROR = "Enter the estimate: the amount and the shop.";
/** "Get the repair estimate" → `estimate {amount, shop, file_uuid?}`. */
export const estimateSchema = z.object({
  amount: z.string().refine((v) => parseAmount(v) > 0, ESTIMATE_ERROR),
  shop: z.string().trim().min(1, ESTIMATE_ERROR),
});
export type EstimateValues = z.input<typeof estimateSchema>;

const INVOICE_ERROR = "Enter the repair invoice: the shop, the amount and the date it was paid.";
/** "Record the repair invoice" → `repair_invoice`; labor and parts are optional. */
export const repairInvoiceSchema = z.object({
  shop: z.string().trim().min(1, INVOICE_ERROR),
  amount: z.string().refine((v) => parseAmount(v) > 0, INVOICE_ERROR),
  labor_amount: optionalAmount,
  parts_amount: optionalAmount,
  paid_on: z
    .string()
    .min(1, INVOICE_ERROR)
    .refine((v) => !isFuture(v), FUTURE_DATE),
});
export type RepairInvoiceValues = z.input<typeof repairInvoiceSchema>;

const OFFER_ERROR = "Enter the insurer's offer: the amount and the day it was offered.";
/** "Record the insurer's offer and the deductible" → `insurer_offer` (handoff 36). */
export const insurerOfferSchema = z.object({
  amount: z.string().refine((v) => parseAmount(v) > 0, OFFER_ERROR),
  offered_on: z
    .string()
    .min(1, OFFER_ERROR)
    .refine((v) => !isFuture(v), "The offer date is in the future."),
  we_pay: optionalAmount,
  note: z.string().max(2000, "Keep the note under 2,000 characters."),
});
export type InsurerOfferValues = z.input<typeof insurerOfferSchema>;

/**
 * "Count the days the unit couldn't work" → `downtime`. `unit` is
 * "truck:{uuid}" or "trailer:{uuid}"; `to` is the day it worked again.
 */
export const downtimeSchema = z
  .object({
    unit: z.string(),
    from: z.string(),
    to: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.unit) {
      ctx.addIssue({ code: "custom", path: ["unit"], message: "Choose the truck or the trailer." });
    }
    if (!v.from || !v.to) {
      ctx.addIssue({
        code: "custom",
        path: [v.from ? "to" : "from"],
        message: "Choose the truck or the trailer and the days it couldn't work.",
      });
      return;
    }
    if (v.to <= v.from) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "The day it worked again must be after the day it went out of service.",
      });
    }
    if (isFuture(v.from) || isFuture(v.to)) {
      ctx.addIssue({ code: "custom", path: ["to"], message: FUTURE_DATE });
    }
  });
export type DowntimeValues = z.input<typeof downtimeSchema>;

/** "Check it's a claim under 49 CFR 370.3" → `written_claim`. */
export const writtenClaimSchema = z.object({
  identifies_shipment: z.boolean(),
  asserts_liability: z.boolean(),
  amount_requested: z.boolean(),
});
export type WrittenClaimValues = z.input<typeof writtenClaimSchema>;

/** "Send the acknowledgment" → `acknowledgment {acknowledged_on}` (today by default). */
export const acknowledgmentSchema = z.object({
  acknowledged_on: z
    .string()
    .min(1, "Enter the day it went out of service.")
    .refine((v) => !isFuture(v), FUTURE_DATE),
});
export type AcknowledgmentValues = z.input<typeof acknowledgmentSchema>;

/**
 * "Report it to the … insurer" → `POST …/insurer-report`. Every field is
 * optional (the backend: now, no number, no adjuster); the adjuster is an
 * existing contact or a name typed in.
 */
export const insurerReportSchema = z.object({
  reported_on: z.string().refine((v) => !isFuture(v), FUTURE_DATE),
  insurer_claim_number: z.string().max(255, "Keep the claim number under 255 characters."),
  adjuster_mode: z.enum(["contact", "typed"]),
  contact_uuid: z.string(),
  name: z.string(),
  organization: z.string(),
  phone_or_email: z.string(),
});
export type InsurerReportValues = z.input<typeof insurerReportSchema>;

export const OSHA_DAYS_MAX = 180;
const oshaDays = (v: string) => {
  const n = Number(v);
  return v.trim() !== "" && Number.isInteger(n) && n >= 1 && n <= OSHA_DAYS_MAX;
};

/** "Enter it on the OSHA 300 log" → `PUT …/osha-entry` (29 CFR 1904.29). */
export const oshaEntrySchema = z
  .object({
    terminal_uuid: z.string(),
    case_number: z.string().trim().min(1, "Enter the case number."),
    classification: z
      .enum(["days_away", "job_transfer_restriction", "other_recordable", ""])
      .refine((v) => v !== "", "Choose the claim type."),
    days_away: z.string(),
    days_restricted: z.string(),
    privacy_case: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.classification === "days_away" && !oshaDays(v.days_away)) {
      ctx.addIssue({
        code: "custom",
        path: ["days_away"],
        message: "Enter the days away from work, 1 to 180.",
      });
    }
    if (v.classification === "job_transfer_restriction" && !oshaDays(v.days_restricted)) {
      ctx.addIssue({
        code: "custom",
        path: ["days_restricted"],
        message: "Enter the days of job transfer or restriction, 1 to 180.",
      });
    }
  });
export type OshaEntryValues = z.input<typeof oshaEntrySchema>;

/** "Record the doctor's work status" → `POST …/work-status`. */
export const workStatusSchema = z
  .object({
    status: z
      .enum(["off_work", "light_duty", "full_duty", ""])
      .refine((v) => v !== "", "Choose the driver's work status."),
    starts_on: z.string().min(1, "Enter the date it starts."),
    ends_on: z.string(),
    limits: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.status === "light_duty" && !v.ends_on) {
      ctx.addIssue({ code: "custom", path: ["ends_on"], message: "Enter when light duty ends." });
    }
    if (v.status === "light_duty" && v.ends_on && v.starts_on && v.ends_on < v.starts_on) {
      ctx.addIssue({
        code: "custom",
        path: ["ends_on"],
        message: "The end date can’t be before the start.",
      });
    }
  });
export type WorkStatusValues = z.input<typeof workStatusSchema>;

/** "Record what happened and where he was treated" → `PUT …/injury` (only these fields). */
export const injuryFactsSchema = z
  .object({
    injury_description: z.string().trim().min(1, "Say what happened."),
    first_care: z.string(),
    clinic_name: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.first_care.trim() && !v.clinic_name.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["first_care"],
        message: "Say where the driver was treated: first care or the clinic.",
      });
    }
  });
export type InjuryFactsValues = z.input<typeof injuryFactsSchema>;
