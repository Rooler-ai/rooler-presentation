import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import { ContractStatus, DriverPayBase } from "@/shared/api/generated/models";
import type {
  OwnerContractCreate,
  OwnerContractRead,
  OwnerContractUpdate,
} from "@/shared/api/generated/models";

const isPercent = (value: string) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && n <= 100;
};

export const ownerContractFormSchema = z
  .object({
    /**
     * The company the contract is written in (`OwnerContractCreate.company_uuid`):
     * the vendor is org-owned, so under several selected companies nothing
     * else names one — and the vehicles must be that company's. Optional here
     * because the form also edits, which never moves a contract; the dialog
     * requires it on create.
     */
    company_uuid: companyUuidSchema(false),
    vendor_uuid: z.string().min(1, "Pick the owner (vendor)"),
    // Two multi-selects rather than a repeating truck-or-trailer row: the
    // wire format is `vehicles: VehicleRef[]` (each ref truck XOR trailer),
    // built by zipping these two arrays together on submit.
    truck_uuids: z.array(z.string()),
    trailer_uuids: z.array(z.string()),
    /** Percent, not a fraction — 12.5 means 12.5%. */
    share_percentage: z
      .string()
      .trim()
      .min(1, "Enter the owner's share")
      .refine(isPercent, "Enter a percent between 0 and 100"),
    driver_pay_base: z.nativeEnum(DriverPayBase),
    contract_number: z.string().trim().max(100),
    status: z.nativeEnum(ContractStatus),
    contract_start_date: z.string().trim(),
    contract_end_date: z.string().trim(),
    notes: z.string().trim().max(1000),
  })
  .superRefine((values, ctx) => {
    if (values.truck_uuids.length === 0 && values.trailer_uuids.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["truck_uuids"],
        message: "Pick at least one truck or trailer",
      });
    }
    if (
      values.contract_start_date &&
      values.contract_end_date &&
      values.contract_end_date < values.contract_start_date
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["contract_end_date"],
        message: "End date can't be earlier than start date",
      });
    }
  });

export type OwnerContractFormValues = z.infer<typeof ownerContractFormSchema>;

export const emptyOwnerContractFormValues = (): OwnerContractFormValues => ({
  company_uuid: "",
  vendor_uuid: "",
  truck_uuids: [],
  trailer_uuids: [],
  share_percentage: "",
  driver_pay_base: DriverPayBase.load_gross,
  contract_number: "",
  status: ContractStatus.active,
  contract_start_date: "",
  contract_end_date: "",
  notes: "",
});

export const ownerContractToFormValues = (
  contract: OwnerContractRead,
): OwnerContractFormValues => ({
  company_uuid: contract.company.uuid,
  vendor_uuid: contract.vendor.uuid,
  // `kind` is an open string on the wire; only "trailer" routes to the
  // trailer slot, everything else (in practice always "truck") to trucks.
  truck_uuids: contract.vehicles.filter((v) => v.kind !== "trailer").map((v) => v.uuid),
  trailer_uuids: contract.vehicles.filter((v) => v.kind === "trailer").map((v) => v.uuid),
  share_percentage: contract.share_percentage,
  driver_pay_base: contract.driver_pay_base,
  contract_number: contract.contract_number ?? "",
  status: contract.status,
  contract_start_date: contract.contract_start_date ?? "",
  contract_end_date: contract.contract_end_date ?? "",
  notes: contract.notes ?? "",
});

const trimToNull = (value: string): string | null => value.trim() || null;

export const ownerContractFormValuesToCreate = (
  values: OwnerContractFormValues,
): OwnerContractCreate => ({
  vendor_uuid: values.vendor_uuid,
  vehicles: [
    ...values.truck_uuids.map((uuid) => ({ truck_uuid: uuid, trailer_uuid: null })),
    ...values.trailer_uuids.map((uuid) => ({ truck_uuid: null, trailer_uuid: uuid })),
  ],
  share_percentage: values.share_percentage.trim(),
  driver_pay_base: values.driver_pay_base,
  contract_number: trimToNull(values.contract_number),
  status: values.status,
  contract_start_date: trimToNull(values.contract_start_date),
  contract_end_date: trimToNull(values.contract_end_date),
  notes: trimToNull(values.notes),
});

export const ownerContractFormValuesToUpdate = (
  values: OwnerContractFormValues,
): OwnerContractUpdate => ({
  share_percentage: values.share_percentage.trim(),
  driver_pay_base: values.driver_pay_base,
  contract_number: trimToNull(values.contract_number),
  status: values.status,
  contract_start_date: trimToNull(values.contract_start_date),
  contract_end_date: trimToNull(values.contract_end_date),
  notes: trimToNull(values.notes),
});
