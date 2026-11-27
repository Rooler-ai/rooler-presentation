"use client";

import { useCallback, useMemo, useState } from "react";
import { differenceInCalendarDays, subDays } from "date-fns";

import { EMPLOYEE_PAY_TYPE_LABELS, type EmployeeTableExport } from "@/entities/employee";
import type { EmployeePayoutGridRow } from "@/shared/api/generated/models";
import { useUrlDateRange } from "@/shared/hooks";
import { toIsoDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DateRangePicker, TruncatedText } from "@/shared/ui";
import {
  buildPayoutGrid,
  PayoutGridTable,
  PayoutNoteCell,
  type PayoutGridColumn,
} from "@/shared/ui/payout-grid";

import {
  useEmployeeSalaryPayoutGridQuery,
  useSaveEmployeePayNoteMutation,
} from "../hooks/use-employee-payout-grid";
import type { EmployeeSalaryDetailRef } from "../hooks/use-employee-pay-query";
import { payoutDetailMonths } from "../lib/payout-grid";
import { EmployeeSalaryDetailDialog } from "./employee-salary-detail-dialog";

/** The grid refuses a longer range. */
const MAX_PAYOUT_GRID_DAYS = 366;

/** `?payout_from=&payout_to=` — the dates, beside the other tabs' own params. */
const FROM_PARAM = "payout_from";
const TO_PARAM = "payout_to";

/** What the tab opens on while the URL carries no dates: the last 30 days up to today. */
const defaultRange = () => {
  const now = new Date();
  return { start: subDays(now, 30), end: now };
};

const dash = <span className="text-label-tertiary">—</span>;

/** The employees' columns between the name and the pay dates. */
const EMPLOYEE_COLUMNS: readonly PayoutGridColumn<EmployeePayoutGridRow>[] = [
  {
    id: "role",
    header: "Role",
    cell: (row) =>
      row.employee.role?.name ? (
        <TruncatedText className="max-w-[180px] text-label-secondary">
          {row.employee.role.name}
        </TruncatedText>
      ) : (
        dash
      ),
  },
  {
    id: "pay_type",
    header: "Pay type",
    // A person paid only for months the range does not reach has none.
    cell: (row) =>
      row.pay_types?.length
        ? row.pay_types.map((type) => EMPLOYEE_PAY_TYPE_LABELS[type] ?? type).join(", ")
        : dash,
  },
];

const companyOf = (row: EmployeePayoutGridRow) => row.company;

/**
 * Employees payable → Salary payout (BAC-544): what left for each office
 * employee on each pay date — an advance on its own day, a settled statement's
 * net on the day it was paid — and what is still owed when the range closes,
 * with their open balances and the accounting note. The drivers' Salary payout
 * on the same shared table; the dates are picked with the app's range picker.
 * A name opens that person's months over the range.
 *
 * The backend's rules (its answers on BAC-544): a column is a `paid_on` — of an
 * advance or of a settled statement — never a payroll run's `paid_at`; a
 * recalled statement or a removed advance leaves the grid and its `due` grows
 * back; an `end_date` in mid-month counts that whole month as owed. The grid
 * counts money on days and the Salary report money for months, so their totals
 * over one span can differ.
 */
export function EmployeePayoutGrid({ detailExport }: { detailExport?: EmployeeTableExport }) {
  const [range, setRange] = useUrlDateRange(defaultRange, { fromKey: FROM_PARAM, toKey: TO_PARAM });
  const params = useMemo(
    () => ({ start_date: toIsoDate(range.start), end_date: toIsoDate(range.end) }),
    [range],
  );
  const rangeTooLong = differenceInCalendarDays(range.end, range.start) + 1 > MAX_PAYOUT_GRID_DAYS;

  const { data, isLoading, isError, error, refetch, isFetching } = useEmployeeSalaryPayoutGridQuery(
    params,
    { enabled: !rangeTooLong },
  );
  const model = useMemo(
    () =>
      data
        ? buildPayoutGrid(data, (row) => ({
            id: `${row.company.uuid}:${row.employee.uuid}`,
            name: row.employee.full_name || "Employee",
          }))
        : undefined,
    [data],
  );

  const canEditNote = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);
  const saveNote = useSaveEmployeePayNoteMutation();
  const renderNote = useCallback(
    (row: EmployeePayoutGridRow) => (
      <PayoutNoteCell
        name={row.employee.full_name || "this person"}
        note={row.note}
        canEdit={canEditNote}
        onSave={(note) =>
          new Promise<boolean>((resolve) =>
            saveNote.mutate(
              { userUuid: row.employee.uuid, companyUuid: row.company.uuid, note },
              { onSuccess: () => resolve(true), onError: () => resolve(false) },
            ),
          )
        }
      />
    ),
    [canEditNote, saveNote],
  );

  const [detailOf, setDetailOf] = useState<(EmployeeSalaryDetailRef & { name: string }) | null>(
    null,
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 pt-3">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <DateRangePicker
          value={range}
          onChange={setRange}
          maxDays={MAX_PAYOUT_GRID_DAYS}
          ariaLabel="Dates"
        />
      </div>

      <PayoutGridTable
        model={model}
        isLoading={isLoading}
        isError={isError}
        error={error}
        onRetry={() => void refetch()}
        isRetrying={isFetching}
        rangeTooLong={rangeTooLong}
        maxDays={MAX_PAYOUT_GRID_DAYS}
        nameHeader="Employee"
        noun={{ one: "employee", many: "employees" }}
        companyOf={companyOf}
        columns={EMPLOYEE_COLUMNS}
        onOpenRow={(row) =>
          setDetailOf({
            userUuid: row.employee.uuid,
            companyUuid: row.company.uuid,
            name: row.employee.full_name || "Employee",
            ...payoutDetailMonths(range),
          })
        }
        showBalance
        renderNote={renderNote}
        emptyTitle="Nobody was paid or is owed in this range"
        emptyDescription="A person appears here when an advance or a settled statement was paid to them on a day inside the range, or when they are still owed as the range closes."
      />

      <EmployeeSalaryDetailDialog
        detailRef={detailOf}
        employeeName={detailOf?.name}
        onClose={() => setDetailOf(null)}
        tableExport={detailExport}
      />
    </div>
  );
}
