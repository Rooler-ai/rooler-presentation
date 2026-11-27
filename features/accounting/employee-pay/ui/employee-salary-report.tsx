"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

import {
  EMPLOYEE_PAY_TYPES,
  EMPLOYEE_PAY_TYPE_LABELS,
  employeePayTypeLabel,
  isEmployeePayType,
  type EmployeeTableExport,
} from "@/entities/employee";
import type { EmployeeSalaryRow, ExportQuery } from "@/shared/api/generated/models";
import { useDebouncedValue, useUrlParam } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatMoney, titleCase } from "@/shared/lib/format";
import {
  HintTooltip,
  MonthYearField,
  SearchField,
  SummaryBreakdownCard,
  toolbarDropdownTriggerClass,
  SummaryHeadlineCard,
  companyColumn,
  useShowCompanyColumn,
} from "@/shared/ui";
import { IconChevronDown } from "@/shared/ui/icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import { QueryFilterError } from "@/shared/ui/query-filters";

import {
  useEmployeeSalaryReportQuery,
  type EmployeeSalaryDetailRef,
} from "../hooks/use-employee-pay-query";
import {
  SALARY_REPORT_PERIOD_LABELS,
  isPayMonth,
  isSalaryReportPeriod,
  payMonthRangeLabel,
  salaryReportRange,
  salaryReportRangeError,
  type SalaryReportPeriod,
} from "../lib/month";
import { EmployeeSalaryDetailDialog } from "./employee-salary-detail-dialog";

const PERIODS = Object.keys(SALARY_REPORT_PERIOD_LABELS) as SalaryReportPeriod[];
/** The period select's "type the months yourself" value (`?report_period=custom&report_from=&report_to=`). */
const CUSTOM_PERIOD = "custom";
const PERIOD_PARAM = "report_period";
const FROM_PARAM = "report_from";
const TO_PARAM = "report_to";
const ALL_TYPES = "all";

const sum = (a: string, b: string): number => Number(a) + Number(b);

/** The header of a column of figures, with what the figure means on hover. */
const moneyHeader = (label: string, hint?: string) =>
  function MoneyHeader() {
    return (
      <span className="flex items-center gap-1">
        {label}
        {hint ? <HintTooltip text={hint} label={label} /> : null}
      </span>
    );
  };

const Money = ({
  value,
  strong,
  tone,
}: {
  value: string | number;
  strong?: boolean;
  tone?: "red";
}) => (
  <span
    className={cn(
      "block text-sm tabular-nums",
      strong && "font-medium",
      tone === "red"
        ? "text-status-red"
        : Number(value) === 0
          ? "text-label-tertiary"
          : "text-label",
    )}
  >
    {formatMoney(value)}
  </span>
);

const rowId = (row: EmployeeSalaryRow): string => `${row.employee.uuid}|${row.company.uuid}`;

const HINTS = {
  beginning:
    "What was still owed when the period opened, for earlier months that someone saved or paid.",
  accrual: "What the months in the period cost: gross minus charges.",
  paid: "Money that left by the end of the period — for its months and for the beginning balance. An advance counts on its own date, the rest on the day the month was marked paid.",
  ending: "Beginning balance plus accrual minus paid: what is still owed when the period closes.",
};

const getColumns = (showCompany: boolean): ColumnDef<EmployeeSalaryRow>[] => [
  {
    id: "employee",
    accessorFn: (row) => row.employee.full_name ?? "",
    header: "Employee",
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium">
          {row.original.employee.full_name || "—"}
        </span>
        {row.original.employee.role?.name ? (
          <span className="truncate text-xs text-label-tertiary">
            {titleCase(row.original.employee.role.name)}
          </span>
        ) : null}
      </div>
    ),
    size: 200,
    minSize: 160,
  },
  ...(showCompany ? [companyColumn<EmployeeSalaryRow>((row) => row.company)] : []),
  {
    id: "pay_type",
    header: "Pay type",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">
        {(row.original.pay_types ?? []).map(employeePayTypeLabel).join(", ") || "—"}
      </span>
    ),
    size: 130,
    minSize: 110,
  },
  {
    id: "months",
    accessorFn: (row) => row.months,
    header: "Months",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="text-sm tabular-nums">{row.original.months}</span>
        {row.original.unpaid_months > 0 ? (
          <span className="text-xs text-label-tertiary">{row.original.unpaid_months} unpaid</span>
        ) : row.original.months === 0 ? (
          // No month of the range is theirs: the row is here for what earlier months still owe.
          <span className="text-xs text-label-tertiary">owed from earlier</span>
        ) : null}
      </div>
    ),
    size: 110,
    minSize: 100,
  },
  {
    id: "beginning_balance",
    accessorFn: (row) => Number(row.beginning_balance),
    header: moneyHeader("Beginning", HINTS.beginning),
    cell: ({ row }) => <Money value={row.original.beginning_balance} />,
    size: 160,
    minSize: 150,
  },
  {
    id: "salary",
    accessorFn: (row) => Number(row.salary_amount),
    header: moneyHeader("Salary"),
    cell: ({ row }) => <Money value={row.original.salary_amount} />,
    size: 120,
    minSize: 100,
  },
  {
    id: "commission",
    accessorFn: (row) => Number(row.commission_amount),
    header: moneyHeader("Commission"),
    cell: ({ row }) => <Money value={row.original.commission_amount} />,
    size: 150,
    minSize: 140,
  },
  {
    id: "bonus",
    accessorFn: (row) => Number(row.bonus),
    header: moneyHeader("Extra pay"),
    cell: ({ row }) => <Money value={row.original.bonus} />,
    size: 110,
    minSize: 90,
  },
  {
    id: "gross",
    accessorFn: (row) => Number(row.gross_pay),
    header: moneyHeader("Gross"),
    cell: ({ row }) => <Money value={row.original.gross_pay} />,
    size: 120,
    minSize: 100,
  },
  {
    id: "charges",
    accessorFn: (row) => Number(row.charge_total),
    header: moneyHeader("Charges"),
    cell: ({ row }) => <Money value={row.original.charge_total} />,
    size: 110,
    minSize: 90,
  },
  {
    id: "accrual",
    accessorFn: (row) => Number(row.accrual),
    header: moneyHeader("Accrual", HINTS.accrual),
    cell: ({ row }) => <Money value={row.original.accrual} strong />,
    size: 140,
    minSize: 130,
  },
  {
    id: "paid",
    accessorFn: (row) => sum(row.paid, row.paid_on_beginning),
    header: moneyHeader("Paid", HINTS.paid),
    cell: ({ row }) => <Money value={sum(row.original.paid, row.original.paid_on_beginning)} />,
    size: 120,
    minSize: 110,
  },
  {
    id: "ending_balance",
    accessorFn: (row) => Number(row.ending_balance),
    header: moneyHeader("Ending", HINTS.ending),
    cell: ({ row }) => (
      <Money
        value={row.original.ending_balance}
        strong
        tone={Number(row.original.ending_balance) < 0 ? "red" : undefined}
      />
    ),
    size: 140,
    minSize: 130,
  },
];

/**
 * Employee pay added up over months (`GET …/employee-pay/reports/salary`): a
 * row per person per company — what the months cost (accrual), what left for
 * them (paid) and what is still owed (ending balance). The cards above are the
 * totals of the rows on screen, as the backend sums them. A row opens the
 * person's months. The list is not paged; sorting is the grid's own.
 */
export function EmployeeSalaryReport({
  tableExport,
  detailExport,
}: {
  tableExport?: EmployeeTableExport;
  detailExport?: EmployeeTableExport;
}) {
  // The period is a preset or two typed months (twelve at most). The params
  // are written in one go, onto the URL as it is at that moment: a setter per
  // key built from the last render's params would let a second write undo the
  // first (both month fields filled in one tick).
  const searchParams = useSearchParams();
  const writeParams = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    const { pathname } = window.location;
    window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
  };
  const periodParam = searchParams.get(PERIOD_PARAM);
  const isCustom = periodParam === CUSTOM_PERIOD;
  const customFrom = searchParams.get(FROM_PARAM);
  const customTo = searchParams.get(TO_PARAM);
  const period: SalaryReportPeriod = isSalaryReportPeriod(periodParam) ? periodParam : "last_3";
  // Said under the fields and never sent: the backend answers `400 range`.
  const customError = isCustom ? salaryReportRangeError(customFrom, customTo) : null;
  const range = useMemo(
    () =>
      isCustom && isPayMonth(customFrom) && isPayMonth(customTo)
        ? { start_month: customFrom, end_month: customTo }
        : salaryReportRange(period),
    [isCustom, customFrom, customTo, period],
  );
  const [typeParam, setTypeParam] = useUrlParam("report_pay_type", {
    method: "replace",
    native: true,
  });
  const payType = isEmployeePayType(typeParam) ? typeParam : undefined;
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const {
    data: report,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useEmployeeSalaryReportQuery(
    { ...range, pay_type: payType, search: search || undefined },
    { enabled: !customError },
  );
  // A range that cannot be asked for shows nothing rather than another range's rows.
  const data = customError ? undefined : report;
  const rows = data?.rows ?? [];

  const exportQuery = useMemo<ExportQuery>(
    () => ({
      params: {
        ...range,
        ...(payType ? { pay_type: payType } : {}),
        ...(search ? { search } : {}),
      },
    }),
    [range, payType, search],
  );

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => getColumns(showCompany), [showCompany]);
  const [detailOf, setDetailOf] = useState<(EmployeeSalaryDetailRef & { name: string }) | null>(
    null,
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 pt-3">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Select
          value={isCustom ? CUSTOM_PERIOD : period}
          onValueChange={(value) =>
            value === CUSTOM_PERIOD
              ? // Starts on the months on screen, so the report does not blink.
                writeParams({
                  [PERIOD_PARAM]: CUSTOM_PERIOD,
                  [FROM_PARAM]: range.start_month,
                  [TO_PARAM]: range.end_month,
                })
              : writeParams({
                  [PERIOD_PARAM]: value === "last_3" ? null : value,
                  [FROM_PARAM]: null,
                  [TO_PARAM]: null,
                })
          }
        >
          <SelectTrigger className="h-9 w-[180px]" aria-label="Period">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((value) => (
              <SelectItem key={value} value={value}>
                {SALARY_REPORT_PERIOD_LABELS[value]}
              </SelectItem>
            ))}
            <SelectItem value={CUSTOM_PERIOD}>Custom months</SelectItem>
          </SelectContent>
        </Select>
        {isCustom ? (
          <>
            <label htmlFor="salary-report-from" className="sr-only">
              First month
            </label>
            <MonthYearField
              id="salary-report-from"
              value={isPayMonth(customFrom) ? `${customFrom}-01` : ""}
              // A half-typed month is not a month yet: the range in use stays
              // (it is said beside the fields) until a whole one is typed.
              onChange={(iso) => (iso ? writeParams({ [FROM_PARAM]: iso.slice(0, 7) }) : undefined)}
              className="h-9 w-[84px]"
            />
            <span className="text-sm text-label-tertiary">to</span>
            <label htmlFor="salary-report-to" className="sr-only">
              Last month
            </label>
            <MonthYearField
              id="salary-report-to"
              value={isPayMonth(customTo) ? `${customTo}-01` : ""}
              onChange={(iso) => (iso ? writeParams({ [TO_PARAM]: iso.slice(0, 7) }) : undefined)}
              className="h-9 w-[84px]"
            />
          </>
        ) : null}
        {customError ? (
          <span className="text-sm text-status-red">{customError}</span>
        ) : (
          <span className="text-sm text-label-secondary">
            {payMonthRangeLabel(range.start_month, range.end_month)}
          </span>
        )}
      </div>

      <div className="shrink-0">
        {isLoading ? (
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-[92px] w-[230px] rounded-xl" />
            <Skeleton className="h-[92px] w-[230px] rounded-xl" />
            <Skeleton className="h-[92px] w-[200px] rounded-xl" />
          </div>
        ) : data ? (
          <div className="flex flex-wrap gap-2">
            <SummaryBreakdownCard
              className="min-h-[92px] content-center"
              rows={[
                { label: "Salary:", value: formatMoney(data.salary_amount) },
                { label: "Commission:", value: formatMoney(data.commission_amount) },
                { label: "Extra pay:", value: formatMoney(data.bonus) },
              ]}
            />
            <SummaryBreakdownCard
              className="min-h-[92px] content-center"
              rows={[
                { label: "Beginning balance:", value: formatMoney(data.beginning_balance) },
                { label: "Accrual:", value: formatMoney(data.accrual) },
                { label: "Paid:", value: formatMoney(sum(data.paid, data.paid_on_beginning)) },
              ]}
            />
            <SummaryHeadlineCard
              className="min-h-[92px]"
              label={`Still owed · ${data.employees} ${data.employees === 1 ? "person" : "people"}`}
              value={formatMoney(data.ending_balance)}
              valueClassName={Number(data.ending_balance) < 0 ? "text-status-red" : undefined}
            />
          </div>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="employee-salary-report"
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          estimatedRowHeight={44}
          columns={columns}
          data={rows}
          getRowId={rowId}
          isLoading={isLoading}
          onRowClick={(row) =>
            setDetailOf({
              userUuid: row.employee.uuid,
              companyUuid: row.company.uuid,
              name: row.employee.full_name || "Employee",
              ...range,
            })
          }
          onExportAll={tableExport?.onExportAll}
          isExportDisabled={tableExport?.isExportDisabled || Boolean(customError)}
          exportQuery={exportQuery}
          exportRowCount={isLoading ? null : rows.length}
          renderToolbarLeft={() => (
            <Select
              value={payType ?? ALL_TYPES}
              onValueChange={(value) => setTypeParam(value === ALL_TYPES ? null : value)}
            >
              <SelectTrigger
                aria-label="Pay type"
                icon={IconChevronDown}
                className={toolbarDropdownTriggerClass}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_TYPES}>All types</SelectItem>
                {EMPLOYEE_PAY_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {EMPLOYEE_PAY_TYPE_LABELS[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          renderToolbarRight={() => (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search employees in the report"
              placeholder="Name"
              className="w-[220px]"
            />
          )}
          renderBeforeBody={
            <QueryFilterError
              isError={isError}
              error={error}
              fallback="Failed to load the salary report"
              onRetry={() => void refetch()}
              isRetrying={isFetching}
            />
          }
          emptyState={
            <p className="py-8 text-center text-sm text-label-tertiary">
              {search || payType
                ? "Nobody matches."
                : "Nobody has pay in this period. A person appears once a contract covers a day of it."}
            </p>
          }
        />
      </div>

      <EmployeeSalaryDetailDialog
        detailRef={detailOf}
        employeeName={detailOf?.name}
        onClose={() => setDetailOf(null)}
        tableExport={detailExport}
      />
    </div>
  );
}
