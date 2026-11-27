"use client";

import type { ReactNode } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { formatDate, titleCase } from "@/shared/lib/format";
import { getApiErrorMessage, isNotFoundError } from "@/shared/lib/errors";
import { CompanyBadge, StatementCell, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { NotInSelectionFallback } from "@/shared/ui/error-boundary";
import type { SalaryPayoutReport } from "@/shared/api/generated/models";

import { useSalaryPayoutQuery } from "../hooks/use-driver-salary-queries";
import { formatCents, toCents } from "@/shared/lib/money-cents";
import { formatPayoutRate } from "../lib/payout-grid";
import { payoutTotals, statementMoney } from "../lib/payout-statements";
import { salaryPayoutExportParams, type SalaryRangeParams } from "../lib/salary-params";
import type { SalaryExportProps } from "./export-props";

const TH = "px-3 py-2 whitespace-nowrap";
const TD = "px-3 py-2 whitespace-nowrap";
const NUM = "px-3 py-2 text-right whitespace-nowrap tabular-nums";

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <span className="text-label-secondary">
    {label} <span className="font-medium text-label">{children}</span>
  </span>
);

/** `paid_at` as the backend's own day — the same day the payout grid files the payment under. */
const paidDay = (paidAt: string | null | undefined): string | null =>
  paidAt ? formatDate(paidAt.slice(0, 10)) : null;

function PayoutBody({ report }: { report: SalaryPayoutReport }) {
  const showCompany = useShowCompanyColumn();
  // The statement page lives under Accounts Payable; without access the number is plain text.
  const canOpenStatement = useCan(PERMISSIONS.AP_PAYROLL_READ);
  const statements = report.statements ?? [];
  const totals = payoutTotals(report);
  const contract = report.contract;
  const truck = report.current_truck?.unit_number?.trim();

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
        {showCompany ? <CompanyBadge company={report.company} /> : null}
        <Fact label="Statements">{report.statement_count ?? statements.length}</Fact>
        {contract?.contract_type ? (
          <Fact label="Contract">
            {titleCase(contract.contract_type)}
            {contract.rate_value
              ? ` · ${formatPayoutRate(contract.rate_type, contract.rate_value)}`
              : ""}
          </Fact>
        ) : null}
        {truck ? <Fact label="Truck">{truck}</Fact> : null}
        <Fact label="Open balances">
          <span className="tabular-nums">{formatCents(toCents(report.balance_total))}</span>
        </Fact>
      </div>

      {report.truncated ? (
        <p role="status" className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label">
          More than 200 statements match this range — only the first 200 are listed. Narrow the
          range to see the rest.
        </p>
      ) : null}

      {statements.length === 0 ? (
        <p className="py-8 text-center text-sm text-label-tertiary">
          No statements for this driver in the range. A statement counts when its pay period starts
          inside it.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[1040px] text-sm text-label">
            <thead>
              <tr className="border-b border-line bg-surface-secondary text-left text-xs font-medium text-label-secondary">
                <th className={TH}>Settlement</th>
                <th className={TH}>Period</th>
                <th className={TH}>Status</th>
                <th className={`${TH} text-right`}>Earnings</th>
                <th className={`${TH} text-right`}>Other pay</th>
                <th className={`${TH} text-right`}>Deduction</th>
                <th className={`${TH} text-right`}>Reimbursement</th>
                <th className={`${TH} text-right`}>Advance</th>
                <th className={`${TH} text-right`}>Net pay</th>
                <th className={`${TH} text-right`}>Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {statements.map((statement) => {
                const money = statementMoney(statement);
                const paidOn = paidDay(statement.paid_at);
                return (
                  <tr key={statement.uuid}>
                    <td className={`${TD} font-medium`}>
                      {canOpenStatement ? (
                        <StatementCell charged statement={statement} />
                      ) : (
                        statement.statement_number?.trim() || "Unnumbered"
                      )}
                    </td>
                    <td className={`${TD} text-label-secondary`}>
                      {formatDate(statement.period_start)} – {formatDate(statement.period_end)}
                    </td>
                    <td className={TD}>{titleCase(statement.status)}</td>
                    <td className={NUM}>{formatCents(money.earnings)}</td>
                    <td className={NUM}>{formatCents(money.otherPay)}</td>
                    <td className={NUM}>{formatCents(money.deductions)}</td>
                    <td className={NUM}>{formatCents(money.reimbursement)}</td>
                    <td className={NUM}>{formatCents(money.advance)}</td>
                    <td className={`${NUM} font-medium`}>{formatCents(money.net)}</td>
                    <td className={NUM}>
                      {formatCents(money.paid)}
                      {paidOn ? (
                        <span className="block text-xs text-label-tertiary">{paidOn}</span>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-line bg-surface-secondary font-semibold">
                <td className={TD} colSpan={3}>
                  Total
                </td>
                <td className={NUM}>{formatCents(totals.earnings)}</td>
                <td className={NUM}>{formatCents(totals.otherPay)}</td>
                <td className={NUM}>{formatCents(totals.deductions)}</td>
                <td className={NUM}>{formatCents(totals.reimbursement)}</td>
                <td className={NUM}>{formatCents(totals.advance)}</td>
                <td className={NUM}>{formatCents(totals.net)}</td>
                <td className={NUM}>{formatCents(totals.paid)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {statements.length > 0 ? (
        <p className="text-xs text-label-tertiary">
          Reimbursement and advance are parts of other pay, not extra money.
        </p>
      ) : null}
    </>
  );
}

export interface DriverPayoutDialogProps {
  /** The driver whose statements to show; `null` keeps the dialog closed. */
  driverUuid: string | null;
  /** The name from the row that opened it — shown until the driver's own data arrives. */
  driverName?: string | null;
  /** The page's dates — the detail always shows the same range as the list behind it. */
  params: SalaryRangeParams;
  onClose: () => void;
  /** The `salary_payout` export. */
  tableExport?: SalaryExportProps;
}

/**
 * Driver detail (`GET /reports/payroll/salary-payout`) — one driver's
 * statements for the page's dates, opened from a row of the report or of the
 * payout grid. Each statement number opens the statement itself.
 */
export function DriverPayoutDialog({
  driverUuid,
  driverName,
  params,
  onClose,
  tableExport,
}: DriverPayoutDialogProps) {
  const { data, isLoading, isError, error, refetch, isFetching } = useSalaryPayoutQuery(
    driverUuid,
    params,
  );
  const name = data?.driver.full_name || driverName || "Driver";
  const exportAll = tableExport?.onExportAll;

  return (
    <Dialog open={driverUuid !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex max-h-[85vh] flex-col gap-0 rounded-3xl p-0 sm:max-w-[1180px]"
      >
        <div className="flex min-h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
          <DialogTitle className="min-w-0 truncate text-xl leading-8 font-medium text-label">
            {name} · {formatDate(params.start_date)} – {formatDate(params.end_date)}
          </DialogTitle>
          <div className="flex shrink-0 items-center gap-4">
            {exportAll && driverUuid ? (
              <Button
                variant="outline"
                size="sm"
                disabled={tableExport?.isExportDisabled || !data || !data.statements?.length}
                onClick={() => {
                  const exportParams = salaryPayoutExportParams(driverUuid, params);
                  exportAll(exportParams, { params: exportParams });
                }}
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
            <div className="flex flex-col gap-2" aria-busy="true">
              <Skeleton className="h-6 w-2/3 rounded-xl" />
              <Skeleton className="h-10 rounded-xl" />
              <Skeleton className="h-10 rounded-xl" />
              <Skeleton className="h-10 rounded-xl" />
            </div>
          ) : isError ? (
            isNotFoundError(error) ? (
              <NotInSelectionFallback
                title="Driver not found in the selected companies"
                description="This driver may belong to a company that isn't selected."
                onRetry={() => void refetch()}
              />
            ) : (
              <div role="alert" className="flex flex-col items-start gap-2 py-6">
                <p className="text-sm text-label-secondary">
                  {getApiErrorMessage(error, "Failed to load the driver's statements")}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void refetch()}
                  disabled={isFetching}
                >
                  {isFetching ? "Retrying…" : "Try again"}
                </Button>
              </div>
            )
          ) : data ? (
            <PayoutBody report={data} />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
