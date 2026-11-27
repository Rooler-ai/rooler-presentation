"use client";

import { useQuery } from "@tanstack/react-query";

import { employeePayKeys } from "@/entities/employee";
import { accountingEmployeeBalancesListEmployeeBalances } from "@/shared/api/generated/accounting-employee-balances/accounting-employee-balances";
import {
  accountingEmployeePayEmployeePayActivity,
  accountingEmployeePayEmployeePayCommissionItems,
  accountingEmployeePayEmployeePayHistory,
  accountingEmployeePayEmployeePayStatement,
  accountingEmployeePayEmployeePayStatementPdf,
  accountingEmployeePayEmployeeSalaryDetail,
  accountingEmployeePayEmployeeSalaryReport,
  accountingEmployeePayGetEmployeePay,
} from "@/shared/api/generated/accounting-employee-pay/accounting-employee-pay";
import {
  accountingEmployeePayStatementsGetEmployeePayStatementActivity,
  accountingEmployeePayStatementsGetEmployeePayStatementCommissionItems,
  accountingEmployeePayStatementsGetEmployeePayStatementPdf,
} from "@/shared/api/generated/accounting-employee-pay-statements/accounting-employee-pay-statements";
import type {
  AccountingEmployeePayEmployeeSalaryReportParams,
  EmployeePayLine,
} from "@/shared/api/generated/models";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";

import { toPayMonth } from "../lib/month";

/**
 * What names one line: the person, the month and the company (a person has a
 * line per company).
 *
 * A line that is on a pay run is a statement and has a uuid of its own. With
 * `statementUuid` set the line is addressed as that statement — the statement
 * page does: its reads and writes go to
 * `/accounting/employee-pay-statements/{uuid}/…`, which take neither the month
 * nor the company (the statement names both). The month drawer (a month of a
 * person's "Pay by month") leaves it out and uses the month routes, which also
 * serve a month on no run. Both answer the same line and run the same rules.
 */
export interface EmployeePayLineRef {
  userUuid: string;
  /** `YYYY-MM`. */
  month: string;
  companyUuid: string;
  statementUuid?: string;
}

export const lineRefOf = (line: EmployeePayLine): EmployeePayLineRef => ({
  userUuid: line.employee.uuid,
  month: toPayMonth(line.month),
  companyUuid: line.company.uuid,
});

/**
 * One line, kept fresh while its drawer is open. `seed` is the row the drawer
 * was opened from, shown at once; every write on the line puts the returned
 * line under this key, so the drawer never waits for a refetch.
 */
export const useEmployeePayLineQuery = (ref: EmployeePayLineRef | null, seed?: EmployeePayLine) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.line(
      scopeKey,
      ref?.userUuid ?? "",
      ref?.month ?? "",
      ref?.companyUuid ?? null,
    ),
    queryFn: () =>
      accountingEmployeePayGetEmployeePay(ref!.userUuid, {
        month: ref!.month,
        company_uuid: ref!.companyUuid,
      }),
    enabled: Boolean(scopeKey) && ref !== null,
    initialData: seed,
    // The seed is the list's row: as old as the list, so it is still refetched.
    initialDataUpdatedAt: 0,
  });
};

/**
 * What a line's commission was counted from, whatever the contract's basis:
 * loads, hired drivers — or nothing for a typed one. Also the only place a
 * line's basis and unit are named in words (`basis_label`, `unit_label`).
 */
export const useEmployeePayCommissionItemsQuery = (
  ref: EmployeePayLineRef | null,
  options: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.commissionItems(
      scopeKey,
      ref?.userUuid ?? "",
      ref?.month ?? "",
      ref?.companyUuid ?? null,
    ),
    queryFn: () =>
      ref!.statementUuid
        ? accountingEmployeePayStatementsGetEmployeePayStatementCommissionItems(ref!.statementUuid)
        : accountingEmployeePayEmployeePayCommissionItems(ref!.userUuid, {
            month: ref!.month,
            company_uuid: ref!.companyUuid,
          }),
    enabled: Boolean(scopeKey) && ref !== null && (options.enabled ?? true),
  });
};

/** Everything done to a month, newest first: saves, advances, charges, paying. */
export const useEmployeePayActivityQuery = (
  ref: EmployeePayLineRef | null,
  options: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.activity(
      scopeKey,
      ref?.userUuid ?? "",
      ref?.month ?? "",
      ref?.companyUuid ?? null,
    ),
    queryFn: () =>
      ref!.statementUuid
        ? accountingEmployeePayStatementsGetEmployeePayStatementActivity(ref!.statementUuid)
        : accountingEmployeePayEmployeePayActivity(ref!.userUuid, {
            month: ref!.month,
            company_uuid: ref!.companyUuid,
          }),
    enabled: Boolean(scopeKey) && ref !== null && (options.enabled ?? true),
  });
};

/**
 * The one-page statement of a month on a pay run — a draft until it is
 * settled. The generated calls type their answer as `void`; asked for a blob,
 * it is the PDF itself.
 */
export const fetchEmployeeStatementPdf = (ref: EmployeePayLineRef): Promise<Blob> =>
  (ref.statementUuid
    ? accountingEmployeePayStatementsGetEmployeePayStatementPdf(ref.statementUuid, {
        responseType: "blob",
      })
    : accountingEmployeePayEmployeePayStatementPdf(
        ref.userUuid,
        { month: ref.month, company_uuid: ref.companyUuid },
        { responseType: "blob" },
      )) as unknown as Promise<Blob>;

/**
 * One person's months, newest first, with the totals over them — the "Pay by
 * month" block of their page. `from` / `to` are `YYYY-MM`, both inclusive;
 * without them the backend answers the last twelve months. Under the
 * employee-pay root key, so a write on any of the lines refreshes it.
 */
export const useEmployeePayHistoryQuery = (
  userUuid: string,
  range: { from?: string; to?: string } = {},
) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.history(scopeKey, userUuid, range),
    queryFn: () => accountingEmployeePayEmployeePayHistory(userUuid, range),
    enabled: Boolean(scopeKey) && Boolean(userUuid),
    placeholderData: (previous) => previous,
  });
};

/**
 * Employee pay added up over months: a row per person per company with what
 * the months cost, what left for them and what is still owed. Not paged.
 */
export const useEmployeeSalaryReportQuery = (
  params: AccountingEmployeePayEmployeeSalaryReportParams,
  options: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.salaryReport(scopeKey, params),
    queryFn: () => accountingEmployeePayEmployeeSalaryReport(params),
    // Off while a typed range is not one the backend takes (`400 range`).
    enabled: Boolean(scopeKey) && (options.enabled ?? true),
    placeholderData: (previous) => previous,
  });
};

/**
 * The statement behind one month of one person — its own uuid and the run it
 * is on, which a row of the salary detail does not carry. `409 no_statement`
 * for a month that is on no run.
 */
export const fetchEmployeeStatement = (ref: EmployeePayLineRef) =>
  accountingEmployeePayEmployeePayStatement(ref.userUuid, {
    month: ref.month,
    company_uuid: ref.companyUuid,
  });

/** What names one row of the report: the person, the company and the months. */
export interface EmployeeSalaryDetailRef {
  userUuid: string;
  companyUuid: string;
  start_month: string;
  end_month: string;
}

/** One person's months in the range, paid and unpaid, under the balances of their report row. */
export const useEmployeeSalaryDetailQuery = (ref: EmployeeSalaryDetailRef | null) => {
  const scopeKey = useScopeKey();
  const params = {
    start_month: ref?.start_month ?? "",
    end_month: ref?.end_month ?? "",
    company_uuid: ref?.companyUuid,
  };
  return useQuery({
    queryKey: employeePayKeys.salaryDetail(scopeKey, ref?.userUuid ?? "", params),
    queryFn: () => accountingEmployeePayEmployeeSalaryDetail(ref!.userUuid, params),
    enabled: Boolean(scopeKey) && ref !== null,
  });
};

/**
 * The person's open balances in the line's company (`/accounting/employee-balances`)
 * — what a typed charge can be put toward as an extra or a different
 * installment. Under the employee-pay root, so settling a statement (which
 * moves a balance) refreshes it.
 */
export const useEmployeeOpenBalancesQuery = (
  ref: EmployeePayLineRef,
  options: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.openBalances(scopeKey, ref.userUuid, ref.companyUuid),
    queryFn: async () => {
      const page = await accountingEmployeeBalancesListEmployeeBalances(
        {
          filters: JSON.stringify({
            "user.uuid": { $eq: ref.userUuid },
            status: { $eq: "open" },
          }),
          limit: 50,
        },
        companyRequestOptions(ref.companyUuid),
      );
      return page.items ?? [];
    },
    enabled: Boolean(scopeKey) && (options.enabled ?? true),
  });
};
