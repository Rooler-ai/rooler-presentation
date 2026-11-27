"use client";

import { useState } from "react";

import { employeePayTypeLabel, type EmployeeTableExport } from "@/entities/employee";
import { logger } from "@/shared/lib";
import type { EmployeeSalaryMonth } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage, isNotFoundError } from "@/shared/lib/errors";
import { formatDate, formatMoney } from "@/shared/lib/format";
import {
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  showApiErrorToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import {
  fetchEmployeeStatement,
  useEmployeeSalaryDetailQuery,
  type EmployeeSalaryDetailRef,
} from "../hooks/use-employee-pay-query";
import { payMonthRangeLabel, payMonthShortLabel, toPayMonth } from "../lib/month";
import { employeePayStatementHref } from "../lib/routes";

/** What raised a charge when it was not typed: a loan installment or a recurring charge. */
const CHARGE_KIND_LABELS: Record<string, string> = { balance: "Balance", recurring: "Recurring" };

const headCell = cn(gridTableHeadCellClass, "whitespace-nowrap");
const moneyHead = cn(headCell, "text-right");
const bodyCell = cn(gridTableBodyCellClass, "px-3 whitespace-nowrap");
const moneyCell = cn(bodyCell, "text-right tabular-nums");

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs font-medium text-label-tertiary">{label}</span>
      <span
        className={cn(
          "tabular-nums text-label",
          strong ? "text-lg font-semibold" : "text-base font-medium",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * "$1,500.00 · 2" with its parts behind it: each advance's day, each charge's
 * reason and what raised it. A real tooltip — it also opens on keyboard focus,
 * which a `title` does not.
 */
function Breakdown({ total, parts }: { total: string; parts: string[] }) {
  if (parts.length === 0) return <span>{formatMoney(total)}</span>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="cursor-default rounded-sm underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {formatMoney(total)}
          {parts.length > 1 ? <span className="text-label-tertiary"> · {parts.length}</span> : null}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-sm">
        <ul className="flex flex-col gap-0.5 text-left">
          {parts.map((part, index) => (
            <li key={`${index}-${part}`}>{part}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}

function Status({ line }: { line: EmployeeSalaryMonth }) {
  if (line.paid) return <span>Paid {formatDate(line.paid_on)}</span>;
  if (line.overdue) {
    return <span className="text-status-red">Overdue since {formatDate(line.due_date)}</span>;
  }
  return (
    <span className="text-label-secondary">
      {line.due_date ? `Due ${formatDate(line.due_date)}` : "Unpaid"}
    </span>
  );
}

/**
 * One person's months in the report's range, oldest first, paid and unpaid —
 * each with its advances, charges and statement — under the same balances as
 * their row on the report. A month that is on a pay run has a statement number
 * — a draft until it is settled — and the number opens the statement's page.
 */
export function EmployeeSalaryDetailDialog({
  detailRef,
  employeeName,
  onClose,
  tableExport,
}: {
  /** The report row to open; `null` keeps the dialog closed. */
  detailRef: EmployeeSalaryDetailRef | null;
  employeeName?: string | null;
  onClose: () => void;
  tableExport?: EmployeeTableExport;
}) {
  const { data, isLoading, isError, error, refetch } = useEmployeeSalaryDetailQuery(detailRef);
  const router = useScopedRouter();
  /** The month whose statement is being looked up (`YYYY-MM-DD`), to lock its link meanwhile. */
  const [openingMonth, setOpeningMonth] = useState<string | null>(null);
  const lines = data?.lines ?? [];

  // A month of the detail carries its statement's number, not its uuid or its
  // run, so the page's address is asked for when the number is clicked.
  const openStatement = async (line: EmployeeSalaryMonth) => {
    if (!detailRef || openingMonth) return;
    setOpeningMonth(line.month);
    try {
      const statement = await fetchEmployeeStatement({
        userUuid: detailRef.userUuid,
        companyUuid: detailRef.companyUuid,
        month: toPayMonth(line.month),
      });
      if (statement.uuid && statement.pay_run?.uuid) {
        router.push(employeePayStatementHref(statement.pay_run.uuid, statement.uuid));
      }
    } catch (lookupError) {
      // `409 no_statement` — the month came off its run meanwhile; in the backend's words.
      // An HTTP failure is already reported below; this reports anything else.
      logger.captureException(lookupError, { source: "employee-salary-detail/open-statement" });
      showApiErrorToast(lookupError, "Could not open the statement.");
    } finally {
      setOpeningMonth(null);
    }
  };

  return (
    <Dialog open={detailRef !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex max-h-[88vh] flex-col gap-0 rounded-3xl p-0 sm:max-w-[min(1380px,calc(100vw-2rem))]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
          <DialogTitle className="truncate text-xl leading-8 font-medium text-label">
            {employeeName || "Employee"}
            {detailRef ? (
              <span className="text-label-tertiary">
                {" "}
                · {payMonthRangeLabel(detailRef.start_month, detailRef.end_month)}
              </span>
            ) : null}
          </DialogTitle>
          <div className="flex shrink-0 items-center gap-3">
            {tableExport && detailRef ? (
              <Button
                variant="outline"
                size="sm"
                disabled={tableExport.isExportDisabled || lines.length === 0}
                onClick={() =>
                  tableExport.onExportAll(
                    undefined,
                    {
                      params: {
                        user_uuid: detailRef.userUuid,
                        start_month: detailRef.start_month,
                        end_month: detailRef.end_month,
                        company_uuid: detailRef.companyUuid,
                      },
                    },
                    lines.length,
                  )
                }
              >
                Export
              </Button>
            ) : null}
            <DialogClose className="text-base leading-5 font-medium text-status-red outline-none">
              Close
            </DialogClose>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {isLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-12 rounded-xl" />
              <Skeleton className="h-10 rounded-xl" />
              <Skeleton className="h-10 rounded-xl" />
            </div>
          ) : isNotFoundError(error) ? (
            // The person has no pay in this range in this company — nothing to retry.
            <p className="py-8 text-center text-sm text-label-tertiary">
              Nothing to show for this person in this period.
            </p>
          ) : isError ? (
            <div className="flex flex-col items-start gap-2 py-6">
              <p className="text-sm text-label-secondary">
                {getApiErrorMessage(error, "Failed to load this person's months")}
              </p>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Try again
              </Button>
            </div>
          ) : data ? (
            <>
              <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
                <Figure label="Company" value={data.company.name} />
                <Figure label="Beginning balance" value={formatMoney(data.beginning_balance)} />
                <Figure label="Accrual" value={formatMoney(data.accrual)} />
                <Figure
                  label="Paid"
                  value={formatMoney(Number(data.paid) + Number(data.paid_on_beginning))}
                />
                <Figure label="Still owed" value={formatMoney(data.ending_balance)} strong />
              </div>

              {lines.length === 0 ? (
                <p className="py-8 text-center text-sm text-label-tertiary">
                  No months in this period: what is owed comes from earlier months.
                </p>
              ) : (
                <GridTable minWidth="min-w-[1320px]">
                  <TableHeader className="bg-surface-secondary">
                    <TableRow className="border-line hover:bg-transparent">
                      <TableHead className={cn(headCell, "w-[96px]")}>Month</TableHead>
                      <TableHead className={cn(headCell, "w-[110px]")}>Statement</TableHead>
                      <TableHead className={cn(headCell, "w-[96px]")}>Pay type</TableHead>
                      <TableHead className={moneyHead}>Salary</TableHead>
                      <TableHead className={moneyHead}>Commission</TableHead>
                      <TableHead className={moneyHead}>Extra pay</TableHead>
                      <TableHead className={moneyHead}>Gross</TableHead>
                      <TableHead className={moneyHead}>Advances</TableHead>
                      <TableHead className={moneyHead}>Charges</TableHead>
                      <TableHead className={moneyHead}>Net</TableHead>
                      <TableHead className={moneyHead}>Paid so far</TableHead>
                      <TableHead className={cn(headCell, "w-[180px]")}>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((line) => (
                      <TableRow key={line.month} className="border-line hover:bg-transparent">
                        <TableCell className={bodyCell}>{payMonthShortLabel(line.month)}</TableCell>
                        <TableCell className={bodyCell}>
                          {line.statement_number ? (
                            <button
                              type="button"
                              onClick={() => void openStatement(line)}
                              disabled={openingMonth !== null}
                              title={line.paid ? undefined : "A draft until it is settled"}
                              className="cursor-pointer font-medium text-primary hover:underline disabled:cursor-default disabled:opacity-60"
                            >
                              {line.statement_number}
                            </button>
                          ) : (
                            <span className="text-label-tertiary">—</span>
                          )}
                        </TableCell>
                        <TableCell className={cn(bodyCell, "font-normal")}>
                          {employeePayTypeLabel(line.pay_type)}
                        </TableCell>
                        <TableCell className={moneyCell}>
                          <span
                            title={
                              line.prorated &&
                              line.days_covered != null &&
                              line.days_in_month != null
                                ? `Prorated: ${line.days_covered} of ${line.days_in_month} days`
                                : undefined
                            }
                          >
                            {formatMoney(line.salary_amount)}
                            {line.prorated ? <span className="text-label-tertiary"> *</span> : null}
                          </span>
                        </TableCell>
                        <TableCell className={moneyCell}>
                          {formatMoney(line.commission_amount)}
                        </TableCell>
                        <TableCell className={moneyCell}>{formatMoney(line.bonus)}</TableCell>
                        <TableCell className={moneyCell}>{formatMoney(line.gross_pay)}</TableCell>
                        <TableCell className={moneyCell}>
                          <Breakdown
                            total={line.advance}
                            parts={(line.advances ?? []).map(
                              (advance) =>
                                `${formatDate(advance.paid_on)} — ${formatMoney(advance.amount)}${advance.note ? ` (${advance.note})` : ""}`,
                            )}
                          />
                        </TableCell>
                        <TableCell className={moneyCell}>
                          <Breakdown
                            total={line.charge_total}
                            parts={(line.charges ?? []).map((charge) => {
                              const kind = CHARGE_KIND_LABELS[charge.kind ?? ""];
                              return `${formatMoney(charge.amount)} — ${charge.reason}${kind ? ` (${kind})` : ""}`;
                            })}
                          />
                        </TableCell>
                        <TableCell
                          className={cn(moneyCell, Number(line.net) < 0 && "text-status-red")}
                        >
                          {formatMoney(line.net)}
                        </TableCell>
                        <TableCell className={moneyCell}>{formatMoney(line.paid_amount)}</TableCell>
                        <TableCell className={cn(bodyCell, "font-normal")}>
                          <Status line={line} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </GridTable>
              )}

              {lines.some((line) => line.prorated) ? (
                <p className="text-xs text-label-tertiary">
                  * Prorated: the contract did not cover the whole month.
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
