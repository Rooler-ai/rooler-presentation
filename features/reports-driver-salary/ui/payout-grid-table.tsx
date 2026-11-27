"use client";

import { useCallback, useMemo } from "react";

import type { PayoutGridRow } from "@/shared/api/generated/models";
import { titleCase } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { PayoutGridTable as SharedPayoutGridTable, PayoutNoteCell } from "@/shared/ui/payout-grid";
import type { PayoutGridColumn } from "@/shared/ui/payout-grid";

import {
  useSalaryPayoutGridQuery,
  useSavePayNoteMutation,
} from "../hooks/use-driver-salary-queries";
import { buildDriverPayoutGrid, formatPayoutRate } from "../lib/payout-grid";
import { MAX_PAYOUT_GRID_DAYS, type SalaryRangeParams } from "../lib/salary-params";

const dash = <span className="text-label-tertiary">—</span>;

/** The drivers' columns between the name and the pay dates. */
const DRIVER_COLUMNS: readonly PayoutGridColumn<PayoutGridRow>[] = [
  {
    id: "type",
    header: "Type",
    cell: (row) => (row.contract_type ? titleCase(row.contract_type) : dash),
  },
  {
    id: "truck",
    header: "Truck",
    cell: (row) => row.current_truck?.unit_number?.trim() || dash,
  },
  {
    id: "rate",
    header: "Rate",
    cell: (row) => formatPayoutRate(row.rate_type, row.rate_value),
    className: "tabular-nums",
  },
];

const companyOf = (row: PayoutGridRow) => row.company;

export interface PayoutGridTableProps {
  params: SalaryRangeParams;
  /** The range is longer than the grid takes — nothing is requested. */
  rangeTooLong: boolean;
  onOpenDriver: (driverUuid: string, driverName: string) => void;
}

/**
 * Salary payout grid (`GET /reports/payroll/salary-payout-grid`) — every
 * driver who was paid inside the range or is still owed, one column per pay
 * date — on the shared payout grid table, with the drivers' Type, Truck and
 * Rate, their open balances and the accounting note (`ap_payroll:update`).
 */
export function PayoutGridTable({ params, rangeTooLong, onOpenDriver }: PayoutGridTableProps) {
  const { data, isLoading, isError, error, refetch, isFetching } = useSalaryPayoutGridQuery(
    params,
    { enabled: !rangeTooLong },
  );
  const canEditNote = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const saveNote = useSavePayNoteMutation();
  const model = useMemo(() => (data ? buildDriverPayoutGrid(data) : undefined), [data]);

  const renderNote = useCallback(
    (row: PayoutGridRow) => (
      <PayoutNoteCell
        name={row.driver.full_name}
        note={row.note}
        canEdit={canEditNote}
        placeholder="How this driver is paid, what to check…"
        onSave={(note) =>
          new Promise<boolean>((resolve) =>
            saveNote.mutate(
              { driverUuid: row.driver.uuid, companyUuid: row.company.uuid, note },
              { onSuccess: () => resolve(true), onError: () => resolve(false) },
            ),
          )
        }
      />
    ),
    [canEditNote, saveNote],
  );

  return (
    <SharedPayoutGridTable
      model={model}
      isLoading={isLoading}
      isError={isError}
      error={error}
      onRetry={() => void refetch()}
      isRetrying={isFetching}
      rangeTooLong={rangeTooLong}
      maxDays={MAX_PAYOUT_GRID_DAYS}
      nameHeader="Driver"
      noun={{ one: "driver", many: "drivers" }}
      companyOf={companyOf}
      columns={DRIVER_COLUMNS}
      onOpenRow={(row) => onOpenDriver(row.driver.uuid, row.driver.full_name)}
      showBalance
      renderNote={renderNote}
      emptyTitle="Nobody was paid or is owed in this range"
      emptyDescription="A driver appears here when a payroll run with their statement was marked paid on a day inside the range, or when they are still owed as the range closes."
    />
  );
}
