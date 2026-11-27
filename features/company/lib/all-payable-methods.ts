import type { PayableMethod } from "@/shared/api/generated/models";

/** All supported payable methods (must stay in sync with PayableMethod union). */
export const ALL_PAYABLE_METHODS: readonly PayableMethod[] = [
  "ACH",
  "Zelle",
  "QuickPay",
  "Cash",
];
