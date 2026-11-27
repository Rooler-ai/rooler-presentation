import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

/** Optional free-text / decimal field kept as a trimmed string in the form. */
const optionalString = z
  .string()
  .optional()
  .transform((s) => (s ?? "").trim());

/** Optional money string, zero or more. Amounts are always positive on the wire
 * now — `is_refundable` says which side of zero the account sits on, so a minus
 * sign can no longer contradict it. Empty is allowed. */
const optionalAmount = () =>
  optionalString.refine((s) => s === "" || /^\d{1,12}(\.\d{1,2})?$/.test(s), {
    message: "Enter a positive amount",
  });

/** Optional strictly-positive money string (> 0, up to 2 decimals). Matches the
 * backend `exclusiveMinimum: 0` on target/installment amounts. Empty is allowed. */
const optionalPositiveMoney = () =>
  optionalString
    .refine((s) => s === "" || /^\d{1,12}(\.\d{1,2})?$/.test(s), { message: "Invalid amount" })
    .refine((s) => s === "" || Number(s) > 0, { message: "Must be > 0" });

/** Optional positive whole number. Empty is allowed. */
const optionalPositiveInt = () =>
  optionalString
    .refine((s) => s === "" || /^\d+$/.test(s), { message: "Whole number only" })
    .refine((s) => s === "" || Number(s) > 0, { message: "Must be > 0" });

export const driverBalanceCreateFormSchema = z
  .object({
    // Exactly one of driver_uuid / vendor_uuid holds the account — same rule
    // as the backend's `BalanceCreate` (422 on neither or both). Optional like
    // the rest of the form's string fields so an omitted key still parses.
    driver_uuid: optionalString,
    vendor_uuid: optionalString,
    /**
     * The company whose books carry a VENDOR's balance (`BalanceCreate.company_uuid`):
     * a vendor is org-owned, so under several selected companies nothing else
     * names one. A driver's balance takes the driver's company — not asked.
     */
    company_uuid: companyUuidSchema(false),
    // The balance "type" is now a FinancialType (category `balance`) rather than a
    // closed enum, so the form carries its uuid and the picker resolves the name.
    financial_type_uuid: z.string().trim().min(1, "Type is required"),
    /**
     * Does the money go back to them at the end? `false` (a loan, an advance)
     * means they are repaying the company; `true` (an escrow, a deposit) means
     * the company holds money that stays theirs. It is the only thing telling
     * an escrow from an overpaid loan, and it decides the sign the backend
     * stores — which is why both amounts below are plain positives.
     */
    is_refundable: z.boolean(),
    /** What is on the account today. 0 for an escrow that starts empty. */
    opening_amount: optionalAmount(),
    total_installments: optionalPositiveInt(),
    installment_amount: optionalPositiveMoney(),
    /** Where it finishes: 0 pays a loan off, 2500 fills an escrow to $2,500. */
    target_amount: optionalAmount(),
    description: optionalString,
    notes: optionalString,
  })
  .superRefine((values, ctx) => {
    const hasDriver = Boolean(values.driver_uuid);
    const hasVendor = Boolean(values.vendor_uuid);
    if (!hasDriver && !hasVendor) {
      // On both fields: the dialog renders only the picker for its owner kind,
      // and an issue on the hidden one blocks submit with nothing on screen.
      for (const path of ["driver_uuid", "vendor_uuid"]) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [path],
          message: "Select a driver or a vendor",
        });
      }
    } else if (hasDriver && hasVendor) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["driver_uuid"],
        message: "Select only one — driver or vendor, not both",
      });
    }
  });

/**
 * The installments carry the distance between opening and target, so a schedule
 * over no distance has nothing to move — the backend answers
 * `BalanceNothingToCollect` (409) and this catches it first.
 *
 * Either direction is fine: down is a loan being repaid, up is an escrow filling
 * or a staged disbursement. Only equality is the error.
 */
const withCollectableSchedule = <T extends z.ZodType<DriverBalanceScheduleFields>>(schema: T) =>
  schema.superRefine((values, ctx) => {
    const hasSchedule = Boolean(values.total_installments || values.installment_amount);
    if (!hasSchedule) return;
    const opening = Number(values.opening_amount || 0);
    const target = Number(values.target_amount || 0);
    if (!Number.isFinite(opening) || !Number.isFinite(target)) return;
    if (opening !== target) return;
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["target_amount"],
      message: "Target equals the opening — there is nothing to collect.",
    });
  });

interface DriverBalanceScheduleFields {
  opening_amount?: string;
  target_amount?: string;
  total_installments?: string;
  installment_amount?: string;
}

export const driverBalanceCreateFormSchemaChecked = withCollectableSchedule(
  driverBalanceCreateFormSchema,
);

export type DriverBalanceCreateFormValues = z.infer<typeof driverBalanceCreateFormSchema>;

/**
 * `is_refundable` is deliberately absent: flipping it on an account that has
 * already moved money would mirror both bounds across zero — a $2,500 escrow the
 * company owes becomes a $2,500 debt the driver owes, with no line written. The
 * backend refuses it; correcting it is delete-and-recreate.
 */
export const driverBalanceUpdateFormSchema = z.object({
  description: optionalString,
  notes: optionalString,
  total_installments: optionalPositiveInt(),
  installment_amount: optionalPositiveMoney(),
  target_amount: optionalAmount(),
});

export type DriverBalanceUpdateFormValues = z.infer<typeof driverBalanceUpdateFormSchema>;
