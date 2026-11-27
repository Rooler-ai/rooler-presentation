"use client";

import { useMemo } from "react";

import {
  countOf,
  useAccountingSyncListOffer,
  useDocumentAccountingSync,
  type AccountingSyncDialogRequest,
  type AccountingSyncItem,
} from "@/entities/accounting-sync";
import { employeePayKeys } from "@/entities/employee";
import { accountingEmployeePayStatementsListEmployeePayStatements } from "@/shared/api/generated/accounting-employee-pay-statements/accounting-employee-pay-statements";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { fetchAllPages } from "@/shared/api/pagination";
import { PERMISSIONS } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

/**
 * An employee pay statement's place in the accounting system (QuickBooks), for
 * its page — as a driver settlement's (BAC-547 Part 9): whether the Sync button
 * is offered, `dialogRequest()` for the dialog it opens, and `followUp`, to call
 * after settling or recalling: in automatic mode the statement is booked (or
 * taken back out) a few seconds later on its own, so its read is asked again.
 * Everything under the employee-pay root is re-read when a sync ends — the
 * statement, the lists whose rows show its state and the runs' roll-up.
 */
export const useStatementAccountingSync = (
  statementUuid: string,
  line: Pick<EmployeePayLine, "company" | "statement_number" | "accounting_sync"> | undefined,
) => {
  const scopeKey = useScopeKey();
  const invalidateKeys = useMemo(() => [employeePayKeys.all(scopeKey)], [scopeKey]);
  const followUpKeys = useMemo(
    () => [employeePayKeys.statement(scopeKey, statementUuid)],
    [scopeKey, statementUuid],
  );

  return useDocumentAccountingSync({
    document: "employee_statement",
    uuid: statementUuid,
    // The number alone: the label becomes the title of the sync's background
    // task, which is kept in localStorage — no person's name there.
    label: line?.statement_number?.trim() || "Statement",
    companyUuid: line?.company.uuid,
    sync: line?.accounting_sync,
    invalidateKeys,
    followUpKeys,
  });
};

/** A statement row as one document of a sync; a month on no run (no uuid) is none. */
const itemsOf = (line: EmployeePayLine): AccountingSyncItem[] =>
  line.uuid
    ? [
        {
          uuid: line.uuid,
          label: [line.statement_number?.trim(), line.employee.full_name?.trim()]
            .filter(Boolean)
            .join(" · "),
          companyUuid: line.company.uuid,
        },
      ]
    : [];

/**
 * "Sync" for the checked rows of an employee pay table, as the drivers' payroll
 * tables have it: `offered` — the user may update employee pay and there is a
 * platform to sync to; `connected` — the "Sync" column shows. The two builders
 * make the request `AccountingSyncDialog` takes: for statements, and for payroll
 * runs, which stand for every statement on them (read when the sync starts).
 */
export const useStatementListAccountingSync = () => {
  const scopeKey = useScopeKey();
  const offer = useAccountingSyncListOffer(PERMISSIONS.EMPLOYEE_PAY_UPDATE);

  return useMemo(() => {
    const invalidateKeys = [employeePayKeys.all(scopeKey)];
    return {
      ...offer,
      /** `onStarted` — the table's "clear selection", run once the sync has started. */
      forStatements: (
        lines: EmployeePayLine[],
        onStarted?: () => void,
      ): AccountingSyncDialogRequest => ({
        document: "employee_statement",
        subject: countOf(lines.length, "statement"),
        items: lines.flatMap(itemsOf),
        invalidateKeys,
        onStarted,
      }),
      forRuns: (runs: { uuid: string }[], onStarted?: () => void): AccountingSyncDialogRequest => ({
        document: "employee_statement",
        subject: countOf(runs.length, "payroll run"),
        invalidateKeys,
        onStarted,
        // Every checked run at once, each read to its end; the statements keep
        // the runs' order.
        items: async () => {
          const perRun = await Promise.all(
            runs.map((run) =>
              fetchAllPages(({ page, limit }) =>
                accountingEmployeePayStatementsListEmployeePayStatements({
                  run_uuid: run.uuid,
                  page,
                  limit,
                }),
              ),
            ),
          );
          return perRun.flat().flatMap(itemsOf);
        },
      }),
    };
  }, [offer, scopeKey]);
};
