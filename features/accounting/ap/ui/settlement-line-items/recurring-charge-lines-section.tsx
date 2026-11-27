"use client";

import { useMemo } from "react";

import { Loader2 } from "lucide-react";

import { getErrorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/components/button";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";

import { ChargeKind } from "@/shared/api/generated/models";

import {
  useChargeLinesByKindQuery,
  useDeleteChargeLineMutation,
} from "../../hooks/use-charge-lines";
import type { ChargeLineRow } from "../../model/charge-line";
import { getRecurringChargeLineColumns } from "./recurring-charge-lines-columns";
import type { SettlementLineSectionProps } from "./types";

/** Sum of the rows on screen, as a decimal string for `formatApMoney`. */
const sumAmounts = (amounts: string[]): string =>
  amounts.reduce((sum, amount) => sum + (Number(amount) || 0), 0).toFixed(2);

/**
 * Recurring deductions this settlement inherited — the charge lines payroll
 * seeded from the driver's active recurring-charge templates.
 *
 * Shares the Charges tab's query (same key, so no second request); the split is
 * on `recurring_charge` being set. Read-only: these belong to the template, not
 * to this period, and the template is edited in company settings.
 */
export function RecurringChargeLinesSection({
  dplUuid,
  payrollRunUuid,
  editable,
}: SettlementLineSectionProps) {
  const { rows: recurringRows, isLoading } = useChargeLinesByKindQuery(
    dplUuid,
    ChargeKind.recurring,
  );

  // "$0.00" for an empty list, not a blank totals row — same as the other tables.
  const total = useMemo(() => sumAmounts(recurringRows.map((row) => row.amount)), [recurringRows]);

  const deleteMutation = useDeleteChargeLineMutation();

  /**
   * Deleted, not excluded. A recurring line is a copy the template stamped onto
   * this period — removing it takes the deduction off this run, and next period
   * the template raises a fresh one. Nothing is left owed, so there is nothing
   * to "collect later".
   *
   * Refused (409) once the payroll line is settled — recall it first.
   */
  const handleDelete = async (lines: ChargeLineRow[], clear: () => void) => {
    try {
      for (const line of lines) {
        await deleteMutation.mutateAsync({ dplUuid, payrollRunUuid, lineUuid: line.uuid });
      }
      showSuccessToast(
        lines.length === 1 ? "Deduction removed." : `${lines.length} deductions removed.`,
      );
      clear();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const columns = useMemo(() => getRecurringChargeLineColumns({ total }), [total]);

  return (
    <div className="mt-4">
      <DataGridTable
        tableId={`ap-recurring-charge-lines-${dplUuid}`}
        columns={columns}
        data={recurringRows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        enableSelection={editable}
        renderBulkActions={(selected, _table, { clearSelection }) => (
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            disabled={deleteMutation.isPending}
            onClick={() => void handleDelete(selected, clearSelection)}
          >
            {deleteMutation.isPending ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
            ) : null}
            Remove from this run ({selected.length})
          </Button>
        )}
        toolbarVariant="bar"
        compactLayout
      />
    </div>
  );
}
