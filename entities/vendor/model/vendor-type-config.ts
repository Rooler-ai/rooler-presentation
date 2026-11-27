import { capitalize } from "@/shared/lib/format";

/** Free-form vendor classifications — suggested options (backend accepts any string). */
export const VENDOR_TYPE_OPTIONS = [
  { value: "truck_shop", label: "Truck shop" },
  { value: "insurance", label: "Insurance" },
  { value: "lease", label: "Lease" },
  { value: "owner_operator", label: "Owner-operator" },
  { value: "fuel", label: "Fuel" },
  { value: "other", label: "Other" },
] as const;

/** Free-form payment methods — suggested options. */
export const PAYMENT_METHOD_OPTIONS = [
  { value: "check", label: "Check" },
  { value: "ach", label: "ACH" },
  { value: "wire", label: "Wire" },
  { value: "zelle", label: "Zelle" },
  { value: "quickpay", label: "QuickPay" },
  { value: "cash", label: "Cash" },
] as const;

const titleCase = (raw: string): string =>
  raw
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => capitalize(w))
    .join(" ");

export const formatVendorType = (value: string | null | undefined): string => {
  if (!value) return "—";
  const known = VENDOR_TYPE_OPTIONS.find((o) => o.value === value);
  return known ? known.label : titleCase(value);
};

export const formatPaymentMethod = (value: string | null | undefined): string => {
  if (!value) return "—";
  const known = PAYMENT_METHOD_OPTIONS.find((o) => o.value === value);
  return known ? known.label : titleCase(value);
};
