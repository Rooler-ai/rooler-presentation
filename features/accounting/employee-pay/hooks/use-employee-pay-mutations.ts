"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { employeePayKeys } from "@/entities/employee";
import {
  accountingEmployeePayAddEmployeePayAdvance,
  accountingEmployeePayAddEmployeePayCharge,
  accountingEmployeePayAddEmployeePayExtra,
  accountingEmployeePayMarkEmployeePayPaid,
  accountingEmployeePayRemoveEmployeePayAdvance,
  accountingEmployeePayEditEmployeePayCharge,
  accountingEmployeePayEditEmployeePayExtra,
  accountingEmployeePayRemoveEmployeePayCharge,
  accountingEmployeePayRemoveEmployeePayExtra,
  accountingEmployeePaySaveEmployeePay,
  accountingEmployeePayUnmarkEmployeePayPaid,
} from "@/shared/api/generated/accounting-employee-pay/accounting-employee-pay";
import {
  accountingEmployeePayStatementsAddEmployeePayStatementCharge,
  accountingEmployeePayStatementsAddEmployeePayStatementPay,
  accountingEmployeePayStatementsChangeEmployeePayStatementStatus,
  accountingEmployeePayStatementsRecallEmployeePayStatement,
  accountingEmployeePayStatementsEditEmployeePayStatementCharge,
  accountingEmployeePayStatementsEditEmployeePayStatementPay,
  accountingEmployeePayStatementsLockEmployeePayStatement,
  accountingEmployeePayStatementsRemoveEmployeePayStatementCharge,
  accountingEmployeePayStatementsRemoveEmployeePayStatementPay,
  accountingEmployeePayStatementsSaveEmployeePayStatement,
  accountingEmployeePayStatementsUnlockEmployeePayStatement,
} from "@/shared/api/generated/accounting-employee-pay-statements/accounting-employee-pay-statements";
import type {
  EmployeePayChargeUpdate,
  EmployeePayExtraUpdate,
  EmployeePayLine,
  EmployeePaySave,
} from "@/shared/api/generated/models";
import { isRefusedWriteError } from "@/shared/lib/errors";
import { useScopeKey } from "@/shared/tenancy";

import { employeeBalanceKeys } from "../../employee-balances/api/query-keys";
import type { EmployeePayLineRef } from "./use-employee-pay-query";

/**
 * Every write on a line answers with the whole updated line. It goes straight
 * under the line's own key — and under the statement's, when the line is
 * addressed as one — so the open drawer or page shows it at once; the lists
 * (runs, statements, a person's months, the report), the run's totals and
 * what is behind the commission are refetched: a line changes those totals,
 * and paying it freezes its loads. The balances
 * are refetched too — settling or recalling moves a loan, a charge toward one
 * changes what it has pending.
 *
 * A refused write (403 / 404 / 409 — someone else settled it, the run was
 * reviewed, it is the viewer's own pay) means the line on screen is older than
 * the server's, so everything is read again and the control that was just
 * refused goes away with it.
 *
 * A line addressed as a statement (`ref.statementUuid`) is written through
 * `/accounting/employee-pay-statements/{uuid}/…`; otherwise through the month
 * routes, where the company is always sent — under several selected companies
 * a write without it is a 422, and the line names its own.
 */
const useLineWrite = <TVars>(
  ref: EmployeePayLineRef,
  mutationFn: (vars: TVars) => Promise<EmployeePayLine>,
) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const lineKey = employeePayKeys.line(scopeKey, ref.userUuid, ref.month, ref.companyUuid);
  const statementKey = ref.statementUuid
    ? employeePayKeys.statement(scopeKey, ref.statementUuid)
    : null;

  return useMutation({
    mutationFn,
    onSuccess: (line) => {
      queryClient.setQueryData(lineKey, line);
      if (statementKey) queryClient.setQueryData(statementKey, line);
      // The line was just written from the response — everything else refetches.
      const written = new Set([lineKey.join("|"), statementKey?.join("|")]);
      void queryClient.invalidateQueries({
        queryKey: employeePayKeys.all(scopeKey),
        predicate: (query) => !written.has(query.queryKey.join("|")),
      });
      void queryClient.invalidateQueries({ queryKey: employeeBalanceKeys.root() });
    },
    onError: (error) => {
      if (!isRefusedWriteError(error)) return;
      void queryClient.invalidateQueries({ queryKey: employeePayKeys.all(scopeKey) });
    },
  });
};

/** Salary, bonus, absent days, note, a typed commission (`null` = back to the calculated one). */
export const useSaveEmployeePayMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, (data: EmployeePaySave) =>
    ref.statementUuid
      ? accountingEmployeePayStatementsSaveEmployeePayStatement(ref.statementUuid, data)
      : accountingEmployeePaySaveEmployeePay(ref.userUuid, data, {
          month: ref.month,
          company_uuid: ref.companyUuid,
        }),
  );

/**
 * Advances are recorded on the person's month only — HR → Employees → Pay by
 * month, the month's drawer (the product owner, 2026-11-24); a statement's page
 * has no advances. So these go through the month routes.
 */
export const useAddEmployeePayAdvanceMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, (data: { paid_on: string; amount: string; note: string | null }) =>
    accountingEmployeePayAddEmployeePayAdvance(ref.userUuid, {
      ...data,
      month: ref.month,
      company_uuid: ref.companyUuid,
    }),
  );

export const useRemoveEmployeePayAdvanceMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, (advanceUuid: string) =>
    accountingEmployeePayRemoveEmployeePayAdvance(ref.userUuid, advanceUuid, {
      company_uuid: ref.companyUuid,
    }),
  );

export const useAddEmployeePayChargeMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, (data: { amount: string; reason: string; balance_uuid?: string | null }) =>
    ref.statementUuid
      ? accountingEmployeePayStatementsAddEmployeePayStatementCharge(ref.statementUuid, data)
      : accountingEmployeePayAddEmployeePayCharge(ref.userUuid, {
          ...data,
          month: ref.month,
          company_uuid: ref.companyUuid,
        }),
  );

/**
 * Change a charge's amount or reason — only what changed is sent (BAC-547).
 * A recurring charge's amount is refused (409 `recurring_amount`), a balance
 * installment's is held to the balance's room (422 `over_balance`).
 */
export const useEditEmployeePayChargeMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(
    ref,
    ({ chargeUuid, data }: { chargeUuid: string; data: EmployeePayChargeUpdate }) =>
      ref.statementUuid
        ? accountingEmployeePayStatementsEditEmployeePayStatementCharge(
            ref.statementUuid,
            chargeUuid,
            data,
          )
        : accountingEmployeePayEditEmployeePayCharge(ref.userUuid, chargeUuid, data, {
            company_uuid: ref.companyUuid,
          }),
  );

export const useRemoveEmployeePayChargeMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, (chargeUuid: string) =>
    ref.statementUuid
      ? accountingEmployeePayStatementsRemoveEmployeePayStatementCharge(
          ref.statementUuid,
          chargeUuid,
        )
      : accountingEmployeePayRemoveEmployeePayCharge(ref.userUuid, chargeUuid, {
          company_uuid: ref.companyUuid,
        }),
  );

/**
 * Add an extra pay line — a bonus, a reimbursement (BAC-547 Part 7). The
 * line's `bonus` is the sum of these, so the gross follows by itself.
 */
export const useAddEmployeePayExtraMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, (data: { amount: string; description: string }) =>
    ref.statementUuid
      ? accountingEmployeePayStatementsAddEmployeePayStatementPay(ref.statementUuid, data)
      : accountingEmployeePayAddEmployeePayExtra(ref.userUuid, {
          ...data,
          month: ref.month,
          company_uuid: ref.companyUuid,
        }),
  );

/** Change a pay line's amount or description — only what changed is sent. */
export const useEditEmployeePayExtraMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, ({ payUuid, data }: { payUuid: string; data: EmployeePayExtraUpdate }) =>
    ref.statementUuid
      ? accountingEmployeePayStatementsEditEmployeePayStatementPay(ref.statementUuid, payUuid, data)
      : accountingEmployeePayEditEmployeePayExtra(ref.userUuid, payUuid, data, {
          company_uuid: ref.companyUuid,
        }),
  );

export const useRemoveEmployeePayExtraMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, (payUuid: string) =>
    ref.statementUuid
      ? accountingEmployeePayStatementsRemoveEmployeePayStatementPay(ref.statementUuid, payUuid)
      : accountingEmployeePayRemoveEmployeePayExtra(ref.userUuid, payUuid, {
          company_uuid: ref.companyUuid,
        }),
  );

/**
 * Lock a statement by hand (BAC-547 Part 8): it keeps its status, and every
 * change beneath it — pay, charges, pay lines, advances, settle, removing it
 * from its run — answers 409 `locked` until it is unlocked. Notes stay open.
 * Statement-addressed only: the month drawer has no lock.
 */
export const useLockEmployeePayStatementMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, () => {
    if (!ref.statementUuid) throw new Error("Only a statement is locked");
    return accountingEmployeePayStatementsLockEmployeePayStatement(ref.statementUuid, {});
  });

/** Lift a hand lock; a settled statement stays settled (it leaves through Recall). */
export const useUnlockEmployeePayStatementMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, () => {
    if (!ref.statementUuid) throw new Error("Only a statement is unlocked");
    return accountingEmployeePayStatementsUnlockEmployeePayStatement(ref.statementUuid);
  });

/** Settles: locks the line and posts the net to the ledger, dated `paidOn`. */
export const useMarkEmployeePayPaidMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, (paidOn: string) =>
    ref.statementUuid
      ? accountingEmployeePayStatementsChangeEmployeePayStatementStatus(ref.statementUuid, {
          status: "settled",
          paid_on: paidOn,
        })
      : accountingEmployeePayMarkEmployeePayPaid(ref.userUuid, {
          month: ref.month,
          company_uuid: ref.companyUuid,
          paid_on: paidOn,
        }),
  );

/** Recalls: unlocks the line and removes its ledger entry; advance entries stay. */
export const useUnmarkEmployeePayPaidMutation = (ref: EmployeePayLineRef) =>
  useLineWrite(ref, () =>
    ref.statementUuid
      ? accountingEmployeePayStatementsRecallEmployeePayStatement(ref.statementUuid)
      : accountingEmployeePayUnmarkEmployeePayPaid(ref.userUuid, {
          month: ref.month,
          company_uuid: ref.companyUuid,
        }),
  );
