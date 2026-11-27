"use client";

import { useCallback, useState } from "react";

import { EmployeePayTypeBadge } from "@/entities/employee";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { getApiErrorCode, isNotFoundError } from "@/shared/lib/errors";
import { formatDate, titleCase } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  FormDrawer,
  PdfViewerSheet,
  PillTabs,
  ScopedLink,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";

import { useUnmarkEmployeePayPaidMutation } from "../hooks/use-employee-pay-mutations";
import {
  fetchEmployeeStatementPdf,
  lineRefOf,
  useEmployeePayLineQuery,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import {
  useAddEmployeesToPayRunMutation,
  usePendingEmployeePayRunsQuery,
} from "../hooks/use-employee-pay-runs";
import { payMonthLabel } from "../lib/month";
import { employeePayRunHref, employeePayStatementHref, newEmployeePayRunHref } from "../lib/routes";
import { payRunAllows } from "../model/pay-run-status";
import { LineActivity } from "./line-activity";
import { LineAdvancesSection } from "./line-advances-section";
import { LineChargesSection } from "./line-charges-section";
import { LineFiguresForm } from "./line-figures-form";
import { LinePaysSection } from "./line-pays-section";
import { LineSum } from "./line-sum";
import { MarkPaidDialog } from "./mark-paid-dialog";
import { PayRunStatusBadge } from "./pay-run-status-badge";

type LineTab = "details" | "activity";

const LINE_TABS: { value: LineTab; label: string }[] = [
  { value: "details", label: "Pay" },
  { value: "activity", label: "Activity" },
];

function DrawerBody({
  line,
  lineRef,
  onOpenCommission,
}: {
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  onOpenCommission: () => void;
}) {
  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);
  const canPayPermission = useCan(PERMISSIONS.EMPLOYEE_PAY_PAY);
  // The backend's own answer (`can_pay`): the viewer holds `employee_pay:pay`
  // and the line is not their own — nobody pays themselves (403 `self_pay`),
  // so advances, mark paid and unmark are not offered there.
  const canPay = line.can_pay === true;
  // The viewer holds a permission and the line still says no: it is their own
  // pay — said to a holder of `:update` alone as much as to one of `:pay`.
  const isOwnLine = (canPayPermission && !canPay) || (canUpdate && line.can_edit === false);
  // A month is paid through a pay run: figures change while it is on no run or
  // on a pending one, it is paid once on a run, and recalled until the run is paid.
  const run = line.pay_run ?? null;
  const allows = payRunAllows(run?.status);
  // Locked by hand on its statement page (BAC-547 Part 8): every change on the
  // month is refused (409 `locked`) until it is unlocked there.
  const handLocked = line.lock != null;
  const canEdit = canUpdate && !line.paid && !handLocked && allows.edit && line.can_edit !== false;
  const canCreateRun = canUpdate;

  // The statement is given its number when the month joins a run; it reads as
  // a draft until the month is paid.
  const statementNumber = run ? (line.statement_number ?? null) : null;
  const [statementOpen, setStatementOpen] = useState(false);
  const [tab, setTab] = useState<LineTab>("details");
  const fetchStatement = useCallback(() => fetchEmployeeStatementPdf(lineRef), [lineRef]);

  const unmarkMutation = useUnmarkEmployeePayPaidMutation(lineRef);
  // On no run yet: the company's pending runs of this month can take the
  // person as they are — the other way in, beside a new run.
  const { data: pendingRuns = [] } = usePendingEmployeePayRunsQuery(
    { companyUuid: lineRef.companyUuid, month: lineRef.month },
    { enabled: !run && canCreateRun },
  );
  const addToRunMutation = useAddEmployeesToPayRunMutation();
  const [markOpen, setMarkOpen] = useState(false);
  const [unmarkOpen, setUnmarkOpen] = useState(false);

  const [pendingSave, setPendingSave] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-medium text-label">
            {line.employee.full_name || "Employee"}
          </span>
          <EmployeePayTypeBadge payType={line.pay_type} />
          {line.paid ? (
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              Paid {formatDate(line.paid_on)}
            </span>
          ) : line.overdue ? (
            <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-800">
              Overdue
            </span>
          ) : null}
        </div>
        <p className="text-sm text-label-secondary">
          {[
            line.employee.role?.name ? titleCase(line.employee.role.name) : null,
            line.company.name,
            line.contract ? `Contract ${line.contract.contract_number}` : null,
            line.due_date ? `Due ${formatDate(line.due_date)}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      <PillTabs
        ariaLabel="Pay line"
        layoutId="employee-pay-line-tab"
        value={tab}
        onChange={setTab}
        items={LINE_TABS}
      />

      {tab === "activity" ? <LineActivity lineRef={lineRef} /> : null}

      {/* Hidden, not unmounted: figures being typed survive a look at the activity. */}
      <div className={tab === "details" ? "flex flex-col gap-5" : "hidden"}>
        {run ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-secondary px-3 py-2">
            <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-label-secondary">
              {statementNumber ? (
                <>
                  Statement <span className="font-medium text-label">{statementNumber}</span> on
                </>
              ) : (
                "On"
              )}{" "}
              payroll run{" "}
              <ScopedLink
                href={employeePayRunHref(run.uuid)}
                className="font-medium text-label hover:text-primary hover:underline"
              >
                {run.settlement_number ?? "draft"}
              </ScopedLink>
              <PayRunStatusBadge status={run.status} />
            </p>
            <div className="flex shrink-0 items-center gap-2">
              {statementNumber ? (
                <Button variant="outline" size="sm" onClick={() => setStatementOpen(true)}>
                  PDF
                </Button>
              ) : null}
              {line.uuid ? (
                <Button variant="outline" size="sm" asChild>
                  <ScopedLink href={employeePayStatementHref(run.uuid, line.uuid)}>
                    Open statement
                  </ScopedLink>
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-secondary px-3 py-2">
            <p className="min-w-0 flex-1 text-sm text-label-secondary">
              This month is on no payroll run yet. Its figures can be prepared here; it is paid once
              it is put on a run.
            </p>
            {canCreateRun ? (
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                {pendingRuns.map((pendingRun) => (
                  <Button
                    key={pendingRun.uuid}
                    variant="outline"
                    size="sm"
                    disabled={addToRunMutation.isPending}
                    onClick={() =>
                      addToRunMutation.mutate(
                        { runUuid: pendingRun.uuid, userUuids: [lineRef.userUuid] },
                        {
                          onSuccess: () =>
                            showSuccessToast(
                              `Added to ${pendingRun.settlement_number ?? "the payroll run"}.`,
                            ),
                          onError: (error) => showApiErrorToast(error, "Could not add to the run."),
                        },
                      )
                    }
                  >
                    Add to {pendingRun.settlement_number ?? "payroll run"}
                  </Button>
                ))}
                {/* The run's company and the person go with the link: the picker
                    opens on this line's company with them already ticked. */}
                <Button variant="outline" size="sm" asChild>
                  <ScopedLink
                    href={newEmployeePayRunHref({
                      month: lineRef.month,
                      companyUuid: lineRef.companyUuid,
                      employeeUuid: lineRef.userUuid,
                    })}
                  >
                    New payroll run
                  </ScopedLink>
                </Button>
              </div>
            ) : null}
          </div>
        )}

        {line.paid ? (
          <p className="text-sm text-label-secondary">
            This month is paid and locked.{" "}
            {allows.recall
              ? "To correct it, unmark it, make the change and mark it paid again."
              : run
                ? "Its payroll run is paid too: retract the run to reviewed before unmarking the month."
                : "It is on no payroll run, so it cannot be unmarked here."}
          </p>
        ) : handLocked ? (
          <p className="text-sm text-label-secondary">
            The statement is locked, so the figures, advances and charges cannot be changed and the
            month cannot be paid. Unlock it on the statement page to change them.
          </p>
        ) : run && !allows.edit ? (
          <p className="text-sm text-label-secondary">
            The payroll run is {run.status}, so the figures, advances and charges are locked.
            Retract the run to pending to change them.
          </p>
        ) : null}

        <LineFiguresForm
          line={line}
          lineRef={lineRef}
          canEdit={canEdit}
          onOpenCommission={onOpenCommission}
          onPendingChange={setPendingSave}
        />

        <LinePaysSection line={line} lineRef={lineRef} canEdit={canEdit} />

        <LineAdvancesSection
          line={line}
          lineRef={lineRef}
          canPay={canPay && !line.paid && !handLocked && allows.edit}
        />
        <LineChargesSection line={line} lineRef={lineRef} canEdit={canEdit} />

        <LineSum line={line} />

        {pendingSave && !line.paid && !handLocked && allows.settle ? (
          <p className="text-sm text-label-secondary">
            Save or discard your changes before paying.
          </p>
        ) : null}

        {isOwnLine ? (
          <p className="text-sm text-label-secondary">
            This is your own pay: someone else has to change it, record its advances and mark it
            paid.
          </p>
        ) : null}

        {canPay && (line.paid ? allows.recall : allows.settle && !handLocked) ? (
          <div className="flex justify-end">
            {line.paid ? (
              <Button
                variant="outline"
                onClick={() => setUnmarkOpen(true)}
                disabled={unmarkMutation.isPending}
              >
                {unmarkMutation.isPending ? <Spinner className="me-2 size-4" aria-hidden /> : null}
                Unmark paid
              </Button>
            ) : (
              <Button onClick={() => setMarkOpen(true)} disabled={pendingSave}>
                Mark paid
              </Button>
            )}
          </div>
        ) : null}
      </div>

      {statementNumber ? (
        <PdfViewerSheet
          open={statementOpen}
          onOpenChange={setStatementOpen}
          title={`Statement ${statementNumber}${line.paid ? "" : " (draft)"}`}
          description={`${line.employee.full_name || "Employee"} · ${payMonthLabel(line.month)}`}
          fetchPdf={fetchStatement}
          downloadFileName={statementNumber}
        />
      ) : null}

      <MarkPaidDialog open={markOpen} onOpenChange={setMarkOpen} line={line} lineRef={lineRef} />

      <ConfirmDialog
        open={unmarkOpen}
        onOpenChange={setUnmarkOpen}
        title={<>Unmark {payMonthLabel(line.month)} as paid?</>}
        description="The line unlocks and the ledger entry of its net is removed; entries of its advances stay. The commission is counted afresh again. The statement keeps its number and reads as a draft until the month is paid again."
        confirmLabel="Unmark"
        variant="default"
        onConfirm={() => {
          unmarkMutation.mutate(undefined, {
            onSuccess: () => showSuccessToast("Unmarked."),
            onError: (error) => showApiErrorToast(error),
          });
          setUnmarkOpen(false);
        }}
      />
    </div>
  );
}

/**
 * One person's pay for one month in one company: the editable figures (salary,
 * a typed commission, absent days, note), the extra pay lines, the advances and charges, the
 * sum down to the net, and paying. A month is paid through a pay run: the
 * drawer says which run it is on (and links to its statement), or offers to
 * create one; mark paid locks the line, unmark reopens it. The Activity tab lists
 * everything done to the month, with who and when. Opened from a month of a
 * person's "Pay by month" block, which seeds it; it then reads the line itself
 * so a write elsewhere shows.
 */
export function EmployeePayLineDrawer({
  line: seed,
  onClose,
  onOpenCommission,
}: {
  /** The row to open on; `null` keeps the drawer closed. */
  line: EmployeePayLine | null;
  onClose: () => void;
  /** Opens what the line's commission was counted from. */
  onOpenCommission: (line: EmployeePayLine) => void;
}) {
  const lineRef = seed ? lineRefOf(seed) : null;
  const { data, error } = useEmployeePayLineQuery(lineRef, seed ?? undefined);
  const line = data ?? seed;
  const canSeeContracts = useCan(PERMISSIONS.EMPLOYEE_CONTRACTS_READ);
  // The row came from the list; read on its own, the line may be gone — its
  // contract was withdrawn, or the person left the selection. The list's row
  // is then not a line to work on.
  const isGone = isNotFoundError(error);
  const hasNoContract = isGone && getApiErrorCode(error) === "no_contract";

  return (
    <FormDrawer
      open={seed !== null}
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={`Pay · ${payMonthLabel(seed?.month)}`}
      size="md"
    >
      {isGone ? (
        <div className="flex flex-col items-start gap-3 rounded-xl bg-surface-secondary px-3 py-3">
          <p className="text-sm text-label-secondary">
            {hasNoContract
              ? `No contract covers ${payMonthLabel(seed?.month)} for ${seed?.employee.full_name || "this person"} any more, so there is nothing to pay. A contract that covers the month brings the line back.`
              : "This line is no longer available — it may belong to a company that is not selected."}
          </p>
          {hasNoContract && canSeeContracts ? (
            <Button variant="outline" size="sm" asChild>
              <ScopedLink href="/hr/contracts?tab=employees">Add a contract</ScopedLink>
            </Button>
          ) : null}
        </div>
      ) : line && lineRef ? (
        <DrawerBody
          // A different line is a different form.
          key={`${lineRef.userUuid}|${lineRef.companyUuid}|${lineRef.month}`}
          line={line}
          lineRef={lineRef}
          onOpenCommission={() => onOpenCommission(line)}
        />
      ) : null}
    </FormDrawer>
  );
}
