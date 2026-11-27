import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

/**
 * The driver salary report and its payout grid (`features/reports-driver-salary`).
 * An entity because Drivers payable's writes (marking a run paid, settling,
 * recalling, deleting) change what they show and must refresh them.
 */
const base = createQueryKeys("reports-driver-salary");

export const driverSalaryKeys = {
  ...base,
  /** Every payout grid of the scope — the prefix a saved note is written under. */
  grids: (scopeKey: QueryScope) => base.sub(scopeKey, "grid"),
  grid: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...base.sub(scopeKey, "grid"), params] as const,
  payout: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...base.sub(scopeKey, "payout"), params] as const,
};
