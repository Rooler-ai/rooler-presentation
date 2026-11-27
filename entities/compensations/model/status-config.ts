import { CompensationDirection, CompensationMode } from "@/shared/api/generated/models";

/** Which way the money moves — the form's Charge | Pay tabs. */
export const COMPENSATION_DIRECTION_OPTIONS: { value: string; label: string }[] = [
  { value: CompensationDirection.charge, label: "Charge" },
  { value: CompensationDirection.pay, label: "Pay" },
];

/** One deduction vs an installment plan; `installments` is charge-only server-side. */
export const COMPENSATION_MODE_OPTIONS: { value: string; label: string }[] = [
  { value: CompensationMode.one_time, label: "One-time" },
  { value: CompensationMode.installments, label: "Installments" },
];

/** Who bears the compensation — the form's Driver | Vendor toggle. */
export const COMPENSATION_PARTY_OPTIONS: { value: "driver" | "vendor"; label: string }[] = [
  { value: "driver", label: "Driver" },
  { value: "vendor", label: "Vendor" },
];
