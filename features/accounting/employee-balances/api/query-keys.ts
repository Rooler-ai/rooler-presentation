import { createQueryKeys } from "@/shared/api/create-query-keys";

const SCOPE = ["accounting", "employee-balances"] as const;

/** `GET /accounting/employee-balances` — the list and one balance (with its payments and schedule). */
export const employeeBalanceKeys = {
  ...createQueryKeys(...SCOPE),
  /**
   * Every scope's employee balances. A write is invalidated by this prefix, not
   * by the current selection's: the same balance is listed under every
   * selection that holds its company.
   */
  root: () => SCOPE,
};
