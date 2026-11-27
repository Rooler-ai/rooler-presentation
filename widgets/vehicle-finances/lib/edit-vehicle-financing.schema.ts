import { z } from "zod";

import {
  FinanceType,
  OwnershipType,
  type VehicleFinanceCreate,
  type VehicleFinanceRead,
  type VehicleFinanceUpdate,
  type VehicleOwnershipCreate,
  type VehicleOwnershipRead,
  type VehicleOwnershipUpdate,
} from "@/shared/api/generated/models";

const moneyField = z
  .string()
  .trim()
  .refine((s) => s === "" || /^\d+(\.\d{1,2})?$/.test(s), "Digits only, up to 2 decimals");

const intField = z
  .string()
  .trim()
  .refine((s) => s === "" || /^\d+$/.test(s), "Whole numbers only");

const dateField = z
  .string()
  .trim()
  .refine((s) => s === "" || /^\d{4}-\d{2}-\d{2}$/.test(s), "Use a valid date");

export const editVehicleFinancingFormSchema = z
  .object({
    // ── Ownership — who holds title ──────────────────────────────────────
    ownership_type: z.union([z.literal(""), z.nativeEnum(OwnershipType)]),
    owner_driver_uuid: z.string(),
    owner_vendor_uuid: z.string(),
    owner_company_name: z.string().trim(),
    purchase_date: dateField,
    purchase_price: moneyField,
    acquisition_odometer: intField,
    depreciation_amount: moneyField,
    ownership_notes: z.string().trim(),
    // ── Finance — how it's being paid for ────────────────────────────────
    finance_type: z.union([z.literal(""), z.nativeEnum(FinanceType)]),
    finance_vendor_uuid: z.string(),
    start_date: dateField,
    first_payment_date: dateField,
    end_date: dateField,
    monthly_payment: moneyField,
    down_payment: moneyField,
    reference_number: z.string().trim(),
    finance_notes: z.string().trim(),
    // loan-only
    loan_amount: moneyField,
    apr: moneyField,
    number_of_payments: intField,
    // lease/rental-only (identical shape, different label per FinanceType's docstring)
    capitalized_cost: moneyField,
    residual_value: moneyField,
    term_months: intField,
    mileage_cap: intField,
    excess_mileage_charge: moneyField,
  })
  .superRefine((values, ctx) => {
    if (values.ownership_type === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ownership_type"],
        message: "Select who holds title",
      });
    }
    if (values.ownership_type === OwnershipType.driver && !values.owner_driver_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["owner_driver_uuid"],
        message: "Select the owning driver",
      });
    }
    if (values.ownership_type === OwnershipType.vendor && !values.owner_vendor_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["owner_vendor_uuid"],
        message: "Select the owning vendor",
      });
    }
  });

export type EditVehicleFinancingFormValues = z.infer<typeof editVehicleFinancingFormSchema>;

export const emptyEditVehicleFinancingFormValues = (): EditVehicleFinancingFormValues => ({
  ownership_type: "",
  owner_driver_uuid: "",
  owner_vendor_uuid: "",
  owner_company_name: "",
  purchase_date: "",
  purchase_price: "",
  acquisition_odometer: "",
  depreciation_amount: "",
  ownership_notes: "",
  finance_type: "",
  finance_vendor_uuid: "",
  start_date: "",
  first_payment_date: "",
  end_date: "",
  monthly_payment: "",
  down_payment: "",
  reference_number: "",
  finance_notes: "",
  loan_amount: "",
  apr: "",
  number_of_payments: "",
  capitalized_cost: "",
  residual_value: "",
  term_months: "",
  mileage_cap: "",
  excess_mileage_charge: "",
});

const toFormOwner = (
  ownership: VehicleOwnershipRead | null | undefined,
): Pick<
  EditVehicleFinancingFormValues,
  | "ownership_type"
  | "owner_driver_uuid"
  | "owner_vendor_uuid"
  | "owner_company_name"
  | "purchase_date"
  | "purchase_price"
  | "acquisition_odometer"
  | "depreciation_amount"
  | "ownership_notes"
> => ({
  ownership_type: ownership?.ownership_type ?? "",
  owner_driver_uuid: ownership?.owner_driver?.uuid ?? "",
  owner_vendor_uuid: ownership?.owner_vendor?.uuid ?? "",
  owner_company_name: ownership?.owner_company_name ?? "",
  purchase_date: ownership?.purchase_date ?? "",
  purchase_price: ownership?.purchase_price ?? "",
  acquisition_odometer: ownership?.acquisition_odometer ?? "",
  depreciation_amount: ownership?.depreciation_amount ?? "",
  ownership_notes: ownership?.notes ?? "",
});

const toFormFinance = (
  finance: VehicleFinanceRead | null | undefined,
): Omit<
  EditVehicleFinancingFormValues,
  | "ownership_type"
  | "owner_driver_uuid"
  | "owner_vendor_uuid"
  | "owner_company_name"
  | "purchase_date"
  | "purchase_price"
  | "acquisition_odometer"
  | "depreciation_amount"
  | "ownership_notes"
> => ({
  finance_type: finance?.finance_type ?? "",
  finance_vendor_uuid: finance?.vendor?.uuid ?? "",
  start_date: finance?.start_date ?? "",
  first_payment_date: finance?.first_payment_date ?? "",
  end_date: finance?.end_date ?? "",
  monthly_payment: finance?.monthly_payment ?? "",
  down_payment: finance?.down_payment ?? "",
  reference_number: finance?.reference_number ?? "",
  finance_notes: finance?.notes ?? "",
  loan_amount: finance?.loan_amount ?? "",
  apr: finance?.apr ?? "",
  number_of_payments: finance?.number_of_payments == null ? "" : String(finance.number_of_payments),
  capitalized_cost: finance?.capitalized_cost ?? "",
  residual_value: finance?.residual_value ?? "",
  term_months: finance?.term_months == null ? "" : String(finance.term_months),
  mileage_cap: finance?.mileage_cap == null ? "" : String(finance.mileage_cap),
  excess_mileage_charge: finance?.excess_mileage_charge ?? "",
});

export const toEditVehicleFinancingFormValues = (
  ownership: VehicleOwnershipRead | null | undefined,
  finance: VehicleFinanceRead | null | undefined,
): EditVehicleFinancingFormValues => ({
  ...toFormOwner(ownership),
  ...toFormFinance(finance),
});

const orNull = (value: string): string | null => (value === "" ? null : value);
const changed = (current: string | null | undefined, next: string) => (current ?? "") !== next;

/** `"1500"` and `"1500.00"` are the same amount — compare parsed, not raw, so a
 * round-tripped read value never reads as "changed" and fires a spurious PATCH
 * (a finance PATCH regenerates the pending schedule, so this isn't free). */
const normalizedMoney = (raw: string): string => {
  if (raw.trim() === "") return "";
  const n = Number(raw);
  return Number.isFinite(n) ? n.toFixed(2) : raw;
};
const moneyChanged = (current: string | null | undefined, next: string) =>
  normalizedMoney(current ?? "") !== normalizedMoney(next);

/**
 * Only the owner field matching `ownershipType` is ever sent — the other two
 * are explicitly nulled rather than left stale. Switching a truck from
 * `driver` to `company` ownership must clear `owner_driver_uuid`, not just add
 * `owner_company_name` alongside it.
 */
const ownerFieldsForType = (
  ownershipType: EditVehicleFinancingFormValues["ownership_type"],
  values: EditVehicleFinancingFormValues,
): Pick<
  VehicleOwnershipCreate,
  "owner_driver_uuid" | "owner_vendor_uuid" | "owner_company_name"
> => ({
  owner_driver_uuid:
    ownershipType === OwnershipType.driver ? orNull(values.owner_driver_uuid) : null,
  owner_vendor_uuid:
    ownershipType === OwnershipType.vendor ? orNull(values.owner_vendor_uuid) : null,
  owner_company_name:
    ownershipType === OwnershipType.company || ownershipType === OwnershipType.other
      ? orNull(values.owner_company_name)
      : null,
});

/** Full ownership create payload — `ownership_type` is required. */
export const formValuesToOwnershipCreate = (
  values: EditVehicleFinancingFormValues,
): VehicleOwnershipCreate => ({
  ownership_type: values.ownership_type as VehicleOwnershipCreate["ownership_type"],
  ...ownerFieldsForType(values.ownership_type, values),
  purchase_date: orNull(values.purchase_date),
  purchase_price: orNull(values.purchase_price),
  acquisition_odometer:
    values.acquisition_odometer === "" ? null : Number(values.acquisition_odometer),
  depreciation_amount: orNull(values.depreciation_amount),
  notes: orNull(values.ownership_notes),
});

/** Only the ownership keys that changed since `source` — empty patch means no-op. */
export const diffOwnershipPatch = (
  source: VehicleOwnershipRead,
  values: EditVehicleFinancingFormValues,
): VehicleOwnershipUpdate => {
  const patch: VehicleOwnershipUpdate = {};
  const nextType = values.ownership_type !== "" ? values.ownership_type : source.ownership_type;
  if (values.ownership_type !== "" && values.ownership_type !== source.ownership_type) {
    patch.ownership_type = values.ownership_type;
  }

  const intendedOwner = ownerFieldsForType(nextType, values);
  const currentOwner = {
    owner_driver_uuid: source.owner_driver?.uuid ?? null,
    owner_vendor_uuid: source.owner_vendor?.uuid ?? null,
    owner_company_name: source.owner_company_name ?? null,
  };
  if (intendedOwner.owner_driver_uuid !== currentOwner.owner_driver_uuid) {
    patch.owner_driver_uuid = intendedOwner.owner_driver_uuid;
  }
  if (intendedOwner.owner_vendor_uuid !== currentOwner.owner_vendor_uuid) {
    patch.owner_vendor_uuid = intendedOwner.owner_vendor_uuid;
  }
  if (intendedOwner.owner_company_name !== currentOwner.owner_company_name) {
    patch.owner_company_name = intendedOwner.owner_company_name;
  }

  if (changed(source.purchase_date, values.purchase_date)) {
    patch.purchase_date = orNull(values.purchase_date);
  }
  if (moneyChanged(source.purchase_price, values.purchase_price)) {
    patch.purchase_price = orNull(values.purchase_price);
  }
  if (changed(source.acquisition_odometer, values.acquisition_odometer)) {
    patch.acquisition_odometer =
      values.acquisition_odometer === "" ? null : Number(values.acquisition_odometer);
  }
  if (moneyChanged(source.depreciation_amount, values.depreciation_amount)) {
    patch.depreciation_amount = orNull(values.depreciation_amount);
  }
  if (changed(source.notes, values.ownership_notes)) {
    patch.notes = orNull(values.ownership_notes);
  }
  return patch;
};

/** Full finance create payload — `finance_type` is required. */
export const formValuesToFinanceCreate = (
  values: EditVehicleFinancingFormValues,
): VehicleFinanceCreate => ({
  finance_type: values.finance_type as VehicleFinanceCreate["finance_type"],
  vendor_uuid: orNull(values.finance_vendor_uuid),
  start_date: orNull(values.start_date),
  first_payment_date: orNull(values.first_payment_date),
  end_date: orNull(values.end_date),
  monthly_payment: orNull(values.monthly_payment),
  down_payment: orNull(values.down_payment),
  reference_number: orNull(values.reference_number),
  notes: orNull(values.finance_notes),
  loan_amount: orNull(values.loan_amount),
  apr: orNull(values.apr),
  number_of_payments: values.number_of_payments === "" ? null : Number(values.number_of_payments),
  capitalized_cost: orNull(values.capitalized_cost),
  residual_value: orNull(values.residual_value),
  term_months: values.term_months === "" ? null : Number(values.term_months),
  mileage_cap: values.mileage_cap === "" ? null : Number(values.mileage_cap),
  excess_mileage_charge: orNull(values.excess_mileage_charge),
});

/** Only the finance keys that changed since `source` — empty patch means no-op. */
export const diffFinancePatch = (
  source: VehicleFinanceRead,
  values: EditVehicleFinancingFormValues,
): VehicleFinanceUpdate => {
  const before = toFormFinance(source);
  const patch: VehicleFinanceUpdate = {};
  if (values.finance_type !== "" && values.finance_type !== before.finance_type) {
    patch.finance_type = values.finance_type;
  }
  if (values.finance_vendor_uuid !== before.finance_vendor_uuid) {
    patch.vendor_uuid = orNull(values.finance_vendor_uuid);
  }
  if (changed(source.start_date, values.start_date)) patch.start_date = orNull(values.start_date);
  if (changed(source.first_payment_date, values.first_payment_date)) {
    patch.first_payment_date = orNull(values.first_payment_date);
  }
  if (changed(source.end_date, values.end_date)) patch.end_date = orNull(values.end_date);
  if (moneyChanged(source.monthly_payment, values.monthly_payment)) {
    patch.monthly_payment = orNull(values.monthly_payment);
  }
  if (moneyChanged(source.down_payment, values.down_payment)) {
    patch.down_payment = orNull(values.down_payment);
  }
  if (changed(source.reference_number, values.reference_number)) {
    patch.reference_number = orNull(values.reference_number);
  }
  if (changed(source.notes, values.finance_notes)) patch.notes = orNull(values.finance_notes);
  if (moneyChanged(source.loan_amount, values.loan_amount)) {
    patch.loan_amount = orNull(values.loan_amount);
  }
  if (moneyChanged(source.apr, values.apr)) patch.apr = orNull(values.apr);
  if (values.number_of_payments !== before.number_of_payments) {
    patch.number_of_payments =
      values.number_of_payments === "" ? null : Number(values.number_of_payments);
  }
  if (moneyChanged(source.capitalized_cost, values.capitalized_cost)) {
    patch.capitalized_cost = orNull(values.capitalized_cost);
  }
  if (moneyChanged(source.residual_value, values.residual_value)) {
    patch.residual_value = orNull(values.residual_value);
  }
  if (values.term_months !== before.term_months) {
    patch.term_months = values.term_months === "" ? null : Number(values.term_months);
  }
  if (values.mileage_cap !== before.mileage_cap) {
    patch.mileage_cap = values.mileage_cap === "" ? null : Number(values.mileage_cap);
  }
  if (moneyChanged(source.excess_mileage_charge, values.excess_mileage_charge)) {
    patch.excess_mileage_charge = orNull(values.excess_mileage_charge);
  }
  return patch;
};

export const isEmptyFinancingPatch = (patch: object): boolean => Object.keys(patch).length === 0;
