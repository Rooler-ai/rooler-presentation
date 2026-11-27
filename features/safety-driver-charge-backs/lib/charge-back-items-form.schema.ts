import { z } from "zod";

import { ContractType } from "@/shared/api/generated/models";
import type {
  ChargeBackItemIn,
  ChargeBackItemRead,
  ChargeBackItemsRead,
  ChargeBackItemsSave,
} from "@/shared/api/generated/models";

/** One row of the lease's charge-back list (handoff safety 12 §8). */
export const chargeBackItemFormSchema = z.object({
  /** A stable key for `useFieldArray`'s rows — not sent to the server. */
  key: z.string(),
  financial_type_uuid: z.string().trim().min(1, "Choose a financial type."),
  computation_text: z
    .string()
    .trim()
    .min(3, "Describe how it's computed (e.g. “$150 per severity point”)."),
  lease_file_uuid: z.string().nullable(),
  /** ISO `yyyy-mm-dd`; empty = unset (`DateField`'s convention). */
  effective_from: z.string(),
});

export type ChargeBackItemFormValues = z.infer<typeof chargeBackItemFormSchema>;

export const chargeBackItemsFormSchema = z.object({
  business_vendor_uuid: z.string().nullable(),
  items: z.array(chargeBackItemFormSchema),
});

export type ChargeBackItemsFormValues = z.infer<typeof chargeBackItemsFormSchema>;

let keySeq = 0;
const nextKey = () => `charge-back-item-${(keySeq += 1)}`;

export const chargeBackItemToFormValues = (item: ChargeBackItemRead): ChargeBackItemFormValues => ({
  key: item.uuid || nextKey(),
  financial_type_uuid: item.financial_type_uuid,
  computation_text: item.computation_text,
  lease_file_uuid: item.lease_file_uuid ?? null,
  effective_from: item.effective_from ?? "",
});

export const emptyChargeBackItemFormValues = (): ChargeBackItemFormValues => ({
  key: nextKey(),
  financial_type_uuid: "",
  computation_text: "",
  lease_file_uuid: null,
  effective_from: "",
});

export const chargeBackItemsToFormValues = (
  read: ChargeBackItemsRead,
): ChargeBackItemsFormValues => ({
  business_vendor_uuid: read.business_vendor_uuid ?? null,
  items: (read.items ?? []).map(chargeBackItemToFormValues),
});

const itemFormValuesToIn = (item: ChargeBackItemFormValues): ChargeBackItemIn => ({
  financial_type_uuid: item.financial_type_uuid,
  computation_text: item.computation_text.trim(),
  lease_file_uuid: item.lease_file_uuid,
  effective_from: item.effective_from || null,
});

/**
 * Only an owner-operator settles as a business (handoff safety 12 §8: "the
 * business an owner-operator settles as"); lease operators / lease owners get
 * no "Settling business" field.
 */
export const chargeBackSettlesAsBusiness = (contractType: string | null | undefined): boolean =>
  contractType === ContractType.owner_operator;

/**
 * The PUT body. `business_vendor_uuid` goes out only for an owner-operator
 * (`settlesAsBusiness`) — left out, the backend keeps what it has, so a
 * contract with no such field never clears it.
 */
export const chargeBackItemsFormValuesToSave = (
  values: ChargeBackItemsFormValues,
  { settlesAsBusiness = true }: { settlesAsBusiness?: boolean } = {},
): ChargeBackItemsSave => ({
  ...(settlesAsBusiness ? { business_vendor_uuid: values.business_vendor_uuid } : {}),
  items: values.items.map(itemFormValuesToIn),
});
