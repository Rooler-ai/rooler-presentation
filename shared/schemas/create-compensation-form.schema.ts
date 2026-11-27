import { z } from "zod";

import { CompensationDirection, CompensationMode } from "@/shared/api/generated/models";

const requiredAmount = z
  .string()
  .refine((s) => s.trim() !== "" && !Number.isNaN(Number(s)) && Number(s) > 0, {
    message: "Enter a positive amount",
  });
const optionalNumber = z
  .string()
  .optional()
  .refine((s) => !s || s.trim() === "" || !Number.isNaN(Number(s)), {
    message: "Enter a valid number",
  });

/**
 * Create/edit form for a compensation (`CompensationCreate`), shared across
 * every source (work order, inspection, …). `direction` mirrors the Charge |
 * Pay tab; `mode` (one-time vs installment plan) is charge-only — the UI
 * forces `one_time` on the Pay tab. `party_type` picks which of
 * `driver_uuid`/`vendor_uuid` is required — exactly one party bears a
 * compensation, and which one is create-only server-side, same as direction/
 * mode. The financial type must belong to the category the direction/mode
 * pair implies (deduction / balance / pay) — the pickers scope their list,
 * the server enforces it.
 */
export const createCompensationFormSchema = z
  .object({
    direction: z.nativeEnum(CompensationDirection),
    mode: z.nativeEnum(CompensationMode),
    party_type: z.enum(["driver", "vendor"]),
    driver_uuid: z
      .union([z.guid(), z.literal("")])
      .nullable()
      .optional(),
    vendor_uuid: z
      .union([z.guid(), z.literal("")])
      .nullable()
      .optional(),
    financial_type_uuid: z
      .union([z.guid(), z.literal("")])
      .nullable()
      .optional(),
    amount: requiredAmount,
    total_installments: optionalNumber,
    installment_amount: optionalNumber,
    description: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.party_type === "driver" && !v.driver_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select a driver",
        path: ["driver_uuid"],
      });
    }
    if (v.party_type === "vendor" && !v.vendor_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select a vendor",
        path: ["vendor_uuid"],
      });
    }
    if (!v.financial_type_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select a financial type",
        path: ["financial_type_uuid"],
      });
    }
    if (v.mode === CompensationMode.installments) {
      const total = Number(v.total_installments);
      if (!v.total_installments?.trim() || !Number.isInteger(total) || total < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "A plan needs at least 2 installments",
          path: ["total_installments"],
        });
      }
    }
  });

export type CreateCompensationFormValues = z.infer<typeof createCompensationFormSchema>;
