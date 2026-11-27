"use client";

import type { ReactNode } from "react";

import { companyColumn, HintTooltip } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { formatCents } from "@/shared/lib/money-cents";
import {
  expenseParts,
  type SalaryMoney,
  type SalaryMoneyColumn,
  type SalaryReportLine,
} from "../lib/salary-report";

const FooterLabel = ({ children }: { children: ReactNode }) => (
  <span className="text-label-secondary">{children}</span>
);

const FooterValue = ({ children }: { children: ReactNode }) => (
  <span className="font-semibold text-label tabular-nums">{children}</span>
);

const Money = ({ cents }: { cents: number }) => (
  <span className="tabular-nums">{formatCents(cents)}</span>
);

/** The expense total, with what it is made of on hover (fuel, tolls, work orders, claims, inspections). */
function ExpenseCell({ line }: { line: SalaryReportLine }) {
  const parts = expenseParts(line.row.expenses);
  if (parts.length === 0) return <Money cents={line.money.expenses} />;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="cursor-help tabular-nums underline decoration-dotted decoration-from-font underline-offset-4 outline-none"
        >
          {formatCents(line.money.expenses)}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <ul className="flex flex-col gap-0.5">
          {parts.map((part) => (
            <li key={part.label} className="flex justify-between gap-4 tabular-nums">
              <span>{part.label}</span>
              <span>{formatCents(part.cents)}</span>
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}

const MONEY_COLUMNS: readonly {
  id: string;
  key: SalaryMoneyColumn;
  label: string;
  hint?: string;
  size: number;
}[] = [
  {
    id: "beginning_balance",
    key: "beginning",
    label: "Beginning balance",
    hint: "What the driver was still owed when the range opened, from earlier pay periods.",
    size: 170,
  },
  {
    id: "earnings",
    key: "earnings",
    label: "Earnings",
    hint: "Trip earnings plus accessories.",
    size: 130,
  },
  { id: "other_pay", key: "otherPay", label: "Other pay", size: 120 },
  { id: "deductions", key: "deductions", label: "Deduction", size: 120 },
  { id: "expenses", key: "expenses", label: "Expense", size: 120 },
  { id: "net_pay", key: "netPay", label: "Net pay", size: 130 },
  {
    id: "accrual",
    key: "accrual",
    label: "Accrual",
    hint: "Settled statements only. An unsettled statement shows in earnings and net pay, but not here.",
    size: 130,
  },
  {
    id: "paid",
    key: "paid",
    label: "Paid",
    hint: "Paid on this range's statements, plus what was paid on the beginning balance. A statement is paid in full once its payroll run is marked paid.",
    size: 130,
  },
  {
    id: "ending_balance",
    key: "ending",
    label: "Ending balance",
    hint: "Still owed when the range closes: beginning balance + accrual − paid.",
    size: 160,
  },
];

export function getSalaryReportColumns({
  totals,
  hasRows,
  showCompany = false,
  onOpenDriver,
}: {
  /** The totals row — the sums of the rows on screen. */
  totals: SalaryMoney;
  hasRows: boolean;
  /** Adds the Company column after the driver — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
  onOpenDriver: (line: SalaryReportLine) => void;
}): ColumnDef<SalaryReportLine>[] {
  const columns: ColumnDef<SalaryReportLine>[] = [
    {
      id: "driver",
      accessorFn: (line) => line.row.driver.full_name,
      header: "Driver",
      footer: () => (hasRows ? <FooterLabel>Total</FooterLabel> : null),
      // Not a DriverPageLink: the name opens the driver's statements for these dates.
      cell: ({ row }) => (
        <Button
          variant="link"
          className="h-auto min-w-0 justify-start p-0 text-sm font-medium"
          onClick={() => onOpenDriver(row.original)}
        >
          <span className="truncate">{row.original.row.driver.full_name || "Open"}</span>
        </Button>
      ),
      size: 220,
      minSize: 150,
      enableHiding: false,
    },
    ...MONEY_COLUMNS.map(({ id, key, label, hint, size }): ColumnDef<SalaryReportLine> => ({
      id,
      // Cents, so a header click sorts by the amount, not by its text.
      accessorFn: (line) => line.money[key],
      header: hint
        ? () => (
            <span className="inline-flex items-center gap-1">
              {label}
              <HintTooltip text={hint} label={label} />
            </span>
          )
        : label,
      footer: () => (hasRows ? <FooterValue>{formatCents(totals[key])}</FooterValue> : null),
      cell: ({ row }) =>
        key === "expenses" ? (
          <ExpenseCell line={row.original} />
        ) : (
          <Money cents={row.original.money[key]} />
        ),
      size,
      minSize: 100,
      ...(key === "ending" ? { meta: { grow: true } } : {}),
    })),
  ];
  // Several companies selected: whose row it is, right after the driver.
  if (showCompany)
    columns.splice(
      1,
      0,
      companyColumn<SalaryReportLine>((line) => line.row.company),
    );
  return columns;
}
