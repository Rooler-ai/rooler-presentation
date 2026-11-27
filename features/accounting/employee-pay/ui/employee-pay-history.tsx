"use client";

import { useState } from "react";

import { EmployeePayTypeBadge } from "@/entities/employee";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { formatDate, formatMoney } from "@/shared/lib/format";
import {
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

import {
  lineRefOf,
  useEmployeePayHistoryQuery,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import {
  PAY_HISTORY_PERIOD_LABELS,
  payHistoryRange,
  payMonthShortLabel,
  type PayHistoryPeriod,
} from "../lib/month";
import { CommissionItemsDialog } from "./commission-items-dialog";
import { EmployeePayLineDrawer } from "./employee-pay-line-drawer";

const PERIODS = Object.keys(PAY_HISTORY_PERIOD_LABELS) as PayHistoryPeriod[];

const headCell = cn(gridTableHeadCellClass, "whitespace-nowrap");
const moneyHead = cn(headCell, "text-right");
const bodyCell = cn(gridTableBodyCellClass, "px-3");
const moneyCell = cn(bodyCell, "text-right tabular-nums");

function Total({ label, value, tone }: { label: string; value: string; tone?: "red" }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs font-medium text-label-tertiary">{label}</span>
      <span
        className={cn(
          "text-base font-semibold tabular-nums",
          tone === "red" ? "text-status-red" : "text-label",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/** Where a month stands: paid (with its statement), overdue, or still to pay by its due date. */
function Status({ line }: { line: EmployeePayLine }) {
  if (line.paid) {
    return (
      <span className="text-sm text-label">
        Paid {formatDate(line.paid_on)}
        {line.statement_number ? (
          <span className="text-label-tertiary"> · {line.statement_number}</span>
        ) : null}
      </span>
    );
  }
  if (line.overdue) {
    return (
      <span className="text-sm text-status-red">Overdue since {formatDate(line.due_date)}</span>
    );
  }
  return (
    <span className="text-sm text-label-secondary">
      {line.due_date ? `Due ${formatDate(line.due_date)}` : "Unpaid"}
    </span>
  );
}

/**
 * One person's pay month by month (`GET …/employee-pay/{user}/history`): a row
 * per month per company with the month line's own figures, and the totals
 * over the period. A row opens the month's line in a drawer, so it is
 * corrected, paid and its statement read from here. Only months that have a
 * line are listed.
 */
export function EmployeePayHistory({ userUuid }: { userUuid: string }) {
  const [period, setPeriod] = useState<PayHistoryPeriod>("last_12");
  const { data, isLoading, isError, error, refetch, isFetching } = useEmployeePayHistoryQuery(
    userUuid,
    payHistoryRange(period),
  );
  const showCompany = useShowCompanyColumn();
  const [openLine, setOpenLine] = useState<EmployeePayLine | null>(null);
  const [commissionOf, setCommissionOf] = useState<EmployeePayLineRef | null>(null);

  const lines = data?.items ?? [];
  const totals = data?.totals;
  const columnCount = showCompany ? 8 : 7;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          {totals ? (
            <>
              <Total label="Paid" value={formatMoney(totals.paid)} />
              <Total
                label="Still to pay"
                value={formatMoney(totals.unpaid)}
                tone={Number(totals.unpaid) < 0 ? "red" : undefined}
              />
              <Total label="Gross" value={formatMoney(totals.gross_pay)} />
              <Total label="Advances" value={formatMoney(totals.advance)} />
              <Total label="Charges" value={formatMoney(totals.charge_total)} />
              <Total label="Cost to the company" value={formatMoney(totals.cost)} />
            </>
          ) : isLoading ? (
            <Skeleton className="h-10 w-80 rounded-xl" />
          ) : null}
        </div>
        <Select value={period} onValueChange={(value) => setPeriod(value as PayHistoryPeriod)}>
          <SelectTrigger className="w-[180px]" aria-label="Period">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((value) => (
              <SelectItem key={value} value={value}>
                {PAY_HISTORY_PERIOD_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <div className="flex flex-col items-start gap-2 py-4">
          <p className="text-sm text-label-secondary">
            {getApiErrorMessage(error, "Failed to load the pay by month")}
          </p>
          <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
            Try again
          </Button>
        </div>
      ) : (
        <GridTable minWidth="min-w-[860px]">
          <TableHeader className="bg-surface-secondary">
            <TableRow className="border-line hover:bg-transparent">
              <TableHead className={cn(headCell, "w-[120px]")}>Month</TableHead>
              {showCompany ? <TableHead className={headCell}>Company</TableHead> : null}
              <TableHead className={cn(headCell, "w-[130px]")}>Pay type</TableHead>
              <TableHead className={moneyHead}>Gross</TableHead>
              <TableHead className={moneyHead}>Advances</TableHead>
              <TableHead className={moneyHead}>Charges</TableHead>
              <TableHead className={moneyHead}>Net</TableHead>
              <TableHead className={cn(headCell, "w-[250px]")}>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow className="border-line hover:bg-transparent">
                <TableCell colSpan={columnCount} className="p-3">
                  <Skeleton className="h-8 rounded-lg" />
                </TableCell>
              </TableRow>
            ) : lines.length === 0 ? (
              <TableRow className="border-line hover:bg-transparent">
                <TableCell
                  colSpan={columnCount}
                  className="py-8 text-center text-sm font-normal text-label-tertiary"
                >
                  No pay in this period. A month appears once a contract covers a day of it.
                </TableCell>
              </TableRow>
            ) : (
              lines.map((line) => (
                <TableRow
                  key={`${line.month}|${line.company.uuid}`}
                  tabIndex={0}
                  onClick={() => setOpenLine(line)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setOpenLine(line);
                    }
                  }}
                  aria-label={`Open pay for ${payMonthShortLabel(line.month)}`}
                  className="cursor-pointer border-line"
                >
                  <TableCell className={cn(bodyCell, "whitespace-nowrap")}>
                    {payMonthShortLabel(line.month)}
                  </TableCell>
                  {showCompany ? (
                    <TableCell className={bodyCell}>{line.company.name}</TableCell>
                  ) : null}
                  <TableCell className={bodyCell}>
                    <EmployeePayTypeBadge payType={line.pay_type} />
                  </TableCell>
                  <TableCell className={moneyCell}>{formatMoney(line.gross_pay)}</TableCell>
                  <TableCell className={moneyCell}>{formatMoney(line.advance)}</TableCell>
                  <TableCell className={moneyCell}>{formatMoney(line.charge_total)}</TableCell>
                  <TableCell className={cn(moneyCell, Number(line.net) < 0 && "text-status-red")}>
                    {formatMoney(line.net)}
                  </TableCell>
                  <TableCell className={cn(bodyCell, "font-normal whitespace-nowrap")}>
                    <Status line={line} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </GridTable>
      )}

      <EmployeePayLineDrawer
        line={openLine}
        onClose={() => setOpenLine(null)}
        onOpenCommission={(line) => setCommissionOf(lineRefOf(line))}
      />
      <CommissionItemsDialog
        lineRef={commissionOf}
        employeeName={openLine?.employee.full_name}
        onClose={() => setCommissionOf(null)}
      />
    </div>
  );
}
