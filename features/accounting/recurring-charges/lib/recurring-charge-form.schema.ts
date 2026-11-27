import { z } from "zod";

import { optionalQuantitySchema } from "@/shared/schemas";

import {
  RecurringChargedPer,
  RecurringDeductionFrequency,
  type RecurringChargeCreate,
  type RecurringChargeUpdate,
} from "@/shared/api/generated/models";

import { isPerMileCharge, type RecurringChargeRow } from "../model/recurring-charge";

/** Positive — a recurring deduction is always subtracted from pay. */
const amountField = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .regex(/^\d+(\.\d{1,2})?$/, "Use digits only, optional cents (up to 2 decimals)")
  .refine((s) => Number(s) > 0, "Amount must be greater than 0");

/** A per-mile rate — the backend keeps four decimals (0.0525) and refuses 0. */
const rateField = z
  .string()
  .trim()
  .min(1, "Enter a rate")
  .regex(/^\d+(\.\d{1,4})?$/, "Use digits only, up to 4 decimals")
  .refine((s) => Number(s) > 0, "Rate must be greater than 0");

const optionalDate = z
  .string()
  .trim()
  .refine((s) => s === "" || /^\d{4}-\d{2}-\d{2}$/.test(s), "Use a valid date");

export const recurringChargeFormSchema = z
  .object({
    // Create takes one target list, at most one of the three populated — a
    // truck/trailer-targeted charge is company-paid and becomes a scheduled
    // payment, not a deduction. Edit keeps whichever single entry the record
    // already has, since a charge's target is not re-assignable.
    driver_uuids: z.array(z.string().min(1)),
    truck_uuids: z.array(z.string().min(1)),
    trailer_uuids: z.array(z.string().min(1)),
    // The label is the financial type's name (category `deduction`); free-text
    // `name` is gone. `description` is now per-driver detail, not the label.
    financial_type_uuid: z.string().min(1, "Select a type"),
    description: z.string().trim().max(255, "Keep it under 255 characters"),
    /** `flat` = amount × quantity on a frequency; the rest = `rate` × the statement's miles. */
    charged_per: z.nativeEnum(RecurringChargedPer),
    // Exactly one of the two is read, by `charged_per` — a flat charge has an
    // amount, a per-mile one a rate. Each is checked in `superRefine`, so the
    // field that is not on screen can never block the save.
    amount: z.string().trim(),
    rate: z.string().trim(),
    /** Units of the amount: what fires each period is amount × quantity — a 5¢/mile charge over 1,240.5 miles is amount 0.05, quantity 1240.5. Empty = plain flat charge. */
    quantity: optionalQuantitySchema,
    frequency: z.nativeEnum(RecurringDeductionFrequency),
    effective_from: optionalDate,
    effective_to: optionalDate,
    notes: z.string().trim(),
  })
  .superRefine((values, ctx) => {
    const perMile = isPerMileCharge(values.charged_per);
    const money = perMile ? rateField.safeParse(values.rate) : amountField.safeParse(values.amount);
    if (!money.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [perMile ? "rate" : "amount"],
        message: money.error.issues[0]?.message ?? "Enter a valid number",
      });
    }
    if (perMile) {
      // Drivers only: a truck or a trailer has no statement to take miles from.
      if (values.driver_uuids.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["driver_uuids"],
          message: "Select at least one driver",
        });
      }
    } else if (
      values.driver_uuids.length === 0 &&
      values.truck_uuids.length === 0 &&
      values.trailer_uuids.length === 0
    ) {
      // The dialog shows exactly one of these three pickers at a time
      // (driven by `targetKind`) — flag all three paths so whichever one is
      // actually mounted renders the message instead of a silent no-op.
      const message = "Select at least one driver, truck, or trailer";
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["driver_uuids"], message });
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["truck_uuids"], message });
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["trailer_uuids"], message });
    }
    if (
      values.effective_from &&
      values.effective_to &&
      values.effective_to < values.effective_from
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["effective_to"],
        message: "End date can't be before the start date",
      });
    }
  });

export type RecurringChargeFormValues = z.infer<typeof recurringChargeFormSchema>;

export const emptyRecurringChargeFormValues = (): RecurringChargeFormValues => ({
  driver_uuids: [],
  truck_uuids: [],
  trailer_uuids: [],
  financial_type_uuid: "",
  description: "",
  charged_per: RecurringChargedPer.flat,
  amount: "",
  rate: "",
  quantity: "",
  // Mirror the backend create default (frequency = "monthly").
  frequency: RecurringDeductionFrequency.monthly,
  effective_from: "",
  effective_to: "",
  notes: "",
});

/** "0.1200" → "0.12": the stored rate is padded to four decimals, the input is not. */
const trimRate = (rate: string | null): string => {
  const value = rate?.trim() ?? "";
  return value.includes(".") ? value.replace(/0+$/, "").replace(/\.$/, "") : value;
};

/** Date strings may arrive as ISO datetimes; a `type=date` input needs YYYY-MM-DD. */
const toDateInput = (value: string | null): string => (value ? value.slice(0, 10) : "");

/**
 * The form after "Charged per" changes: whatever the new choice does not read is
 * cleared, so nothing typed for the other kind is left behind to be submitted —
 * a per-mile charge drops the amount, quantity, frequency and any truck or
 * trailer; a flat one drops the rate.
 */
export const recurringChargeValuesForChargedPer = (
  values: RecurringChargeFormValues,
  chargedPer: RecurringChargedPer,
): RecurringChargeFormValues =>
  isPerMileCharge(chargedPer)
    ? {
        ...values,
        charged_per: chargedPer,
        amount: "",
        quantity: "",
        frequency: emptyRecurringChargeFormValues().frequency,
        truck_uuids: [],
        trailer_uuids: [],
      }
    : { ...values, charged_per: chargedPer, rate: "" };

export const recurringChargeRowToFormValues = (
  row: RecurringChargeRow,
): RecurringChargeFormValues => {
  const perMile = isPerMileCharge(row.charged_per);
  return {
    driver_uuids: row.driver_uuid ? [row.driver_uuid] : [],
    truck_uuids: row.truck_uuid ? [row.truck_uuid] : [],
    trailer_uuids: row.trailer_uuid ? [row.trailer_uuid] : [],
    financial_type_uuid: row.financial_type_uuid,
    description: row.description ?? "",
    charged_per: row.charged_per,
    // On a per-mile charge `amount` is only the rate rounded to cents, and the
    // quantity is not read — neither belongs in the form.
    amount: perMile ? "" : (row.amount?.trim() ?? ""),
    rate: perMile ? trimRate(row.rate) : "",
    quantity: perMile ? "" : (row.quantity?.trim() ?? ""),
    frequency: row.frequency,
    effective_from: toDateInput(row.effective_from),
    effective_to: toDateInput(row.effective_to),
    notes: row.notes?.trim() ?? "",
  };
};

/** Omit rather than send `[]` — the DTO's arrays are all optional. */
const arrayOrUndefined = (values: string[]): string[] | undefined =>
  values.length > 0 ? values : undefined;

/**
 * A per-mile charge is sent as `charged_per` + `rate` for drivers only. `amount`,
 * `quantity` and `frequency` are left out (the backend does not read them), and
 * so are trucks and trailers (422). A flat charge goes exactly as it always did.
 */
export const recurringChargeFormValuesToCreate = (
  values: RecurringChargeFormValues,
): RecurringChargeCreate => {
  const common = {
    financial_type_uuid: values.financial_type_uuid,
    description: values.description.trim() || null,
    effective_from: values.effective_from || null,
    effective_to: values.effective_to || null,
    notes: values.notes.trim() || null,
  };
  if (isPerMileCharge(values.charged_per)) {
    return {
      driver_uuids: arrayOrUndefined(values.driver_uuids),
      ...common,
      charged_per: values.charged_per,
      rate: values.rate.trim(),
    };
  }
  return {
    driver_uuids: arrayOrUndefined(values.driver_uuids),
    truck_uuids: arrayOrUndefined(values.truck_uuids),
    trailer_uuids: arrayOrUndefined(values.trailer_uuids),
    ...common,
    amount: values.amount.trim(),
    quantity: values.quantity.trim() || undefined,
    frequency: values.frequency,
  };
};

/**
 * `charged_per` is not patchable, and the backend answers 400 to `amount` on a
 * per-mile charge or `rate` on a flat one — so only the one that applies is sent.
 */
export const recurringChargeFormValuesToUpdate = (
  values: RecurringChargeFormValues,
): RecurringChargeUpdate => {
  // `financial_type_uuid` is deliberately not patchable: re-typing a live charge
  // would rewrite the label on every statement it has already produced. Stop it
  // (`is_active: false`) and create the right one instead.
  const common = {
    description: values.description.trim() || null,
    effective_from: values.effective_from || null,
    effective_to: values.effective_to || null,
    notes: values.notes.trim() || null,
  };
  if (isPerMileCharge(values.charged_per)) {
    return { ...common, rate: values.rate.trim() };
  }
  return {
    ...common,
    amount: values.amount.trim(),
    quantity: values.quantity.trim() || undefined,
    frequency: values.frequency,
  };
};
