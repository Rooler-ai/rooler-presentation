/**
 * Query keys of the three employee caches. They live in the entity because a
 * write in one screen changes what the others show: a contract decides who is
 * on the pay sheet and which pay type the Employees list names.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const employeeBase = createQueryKeys("hr", "employees");

/** `GET /hr/employees` — the Employees list, one person, and the positions already in use. */
export const employeeKeys = {
  ...employeeBase,
  jobTitles: (scopeKey: QueryScope) => employeeBase.sub(scopeKey, "job-titles"),
};

/** `GET /settings/hr/employee-contracts`. */
export const employeeContractKeys = createQueryKeys("accounting", "employee-contracts");

const payBase = createQueryKeys("accounting", "employee-pay");

/** One line's own sub-key: the person, the month and the company (a person has a line per company). */
const lineSub =
  (part: string) =>
  (scopeKey: QueryScope, userUuid: string, month: string, companyUuid: string | null) =>
    payBase.sub(scopeKey, part, userUuid, month, companyUuid ?? "none");

/**
 * `GET /accounting/employee-pay/…` — the month lines and everything read
 * beside them: one line, what its commission was counted from, its activity,
 * one person's months and statements, the report over months. All under one
 * root, so a write on a line refreshes every one of them.
 */
export const employeePayKeys = {
  ...payBase,
  line: lineSub("line"),
  commissionItems: lineSub("commission-items"),
  activity: lineSub("activity"),
  history: (scopeKey: QueryScope, userUuid: string, params: unknown) =>
    payBase.sub(scopeKey, "history", userUuid, params),
  salaryReport: (scopeKey: QueryScope, params: unknown) =>
    payBase.sub(scopeKey, "salary-report", params),
  /** Every payout grid of the scope — the prefix a saved accounting note is written under. */
  payoutGrids: (scopeKey: QueryScope) => payBase.sub(scopeKey, "payout-grid"),
  payoutGrid: (scopeKey: QueryScope, params: unknown) =>
    [...payBase.sub(scopeKey, "payout-grid"), params] as const,
  salaryDetail: (scopeKey: QueryScope, userUuid: string, params: unknown) =>
    payBase.sub(scopeKey, "salary-detail", userUuid, params),
  /* Pay runs (`/accounting/employee-pay-runs`) and the statements on them
     (`/accounting/employee-pay-statements`) — the same months, batched. */
  runs: (scopeKey: QueryScope, params: unknown) => payBase.sub(scopeKey, "runs", params),
  run: (scopeKey: QueryScope, runUuid: string) => payBase.sub(scopeKey, "run", runUuid),
  runTotals: (scopeKey: QueryScope, runUuid: string) =>
    payBase.sub(scopeKey, "run-totals", runUuid),
  runCandidates: (scopeKey: QueryScope, params: unknown) =>
    payBase.sub(scopeKey, "run-candidates", params),
  runStatements: (scopeKey: QueryScope, params: unknown) =>
    payBase.sub(scopeKey, "run-statements", params),
  /** A person's open balances in one company — what a charge can be put toward. */
  openBalances: (scopeKey: QueryScope, userUuid: string, companyUuid: string | null) =>
    payBase.sub(scopeKey, "open-balances", userUuid, companyUuid ?? "none"),
  statement: (scopeKey: QueryScope, statementUuid: string) =>
    payBase.sub(scopeKey, "statement", statementUuid),
  /** Whether a statement went to its employee (`/accounting/submissions/by-source`). */
  submission: (scopeKey: QueryScope, statementUuid: string, employeeUuid: string) =>
    payBase.sub(scopeKey, "submission", statementUuid, employeeUuid),
  /** Every statement's submission — the prefix a whole run's send refreshes. */
  submissions: (scopeKey: QueryScope) => payBase.sub(scopeKey, "submission"),
};
