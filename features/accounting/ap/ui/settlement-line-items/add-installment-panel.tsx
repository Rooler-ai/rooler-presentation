"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { ArrowLeft, Loader2, Plus } from "lucide-react";

import { getErrorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { ProgressCell, showErrorToast, showSuccessToast } from "@/shared/ui";
import type { InstallmentRead } from "@/shared/api/generated/models";

import { useIncludeInstallmentMutation } from "../../hooks/use-charge-lines";
import { useIncludableInstallmentsQuery } from "../../hooks/use-installments-query";
import { formatApMoney } from "../../lib/formatters";
import { ColumnHeader } from "../column-header";

export interface AddInstallmentPanelProps {
  dplUuid: string;
  driverUuid: string;
  payrollRunUuid: string;
  onAdded?: () => void;
  onBack: () => void;
}

/**
 * Pick balance installments to collect on this settlement.
 *
 * There is no "include" endpoint for a balance the way there is for an accessory
 * — a recovery *is* a charge line, so adding one here creates the line that
 * points at the installment. Only installments still `pending` and not already
 * linked to a line are offered; anything else is on a run.
 *
 * Deliberately not the create-run picker: this is scoped to one driver and one
 * settlement, the same way Attach trip is.
 */
export function AddInstallmentPanel({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  onAdded,
  onBack,
}: AddInstallmentPanelProps) {
  const { rows, isLoading } = useIncludableInstallmentsQuery(driverUuid);
  const includeMutation = useIncludeInstallmentMutation();

  const add = async (installments: InstallmentRead[], clear: () => void) => {
    if (!installments.length) return;
    try {
      for (const installment of installments) {
        await includeMutation.mutateAsync({ installment, driverUuid, dplUuid, payrollRunUuid });
      }
      showSuccessToast(
        installments.length === 1
          ? "Installment added."
          : `${installments.length} installments added.`,
      );
      clear();
      onAdded?.();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const columns = useMemo<ColumnDef<InstallmentRead>[]>(
    () => [
      {
        id: "account",
        accessorFn: (row) => row.balance?.financial_type?.name ?? "",
        header: () => <ColumnHeader icon={Plus} label="Account" />,
        cell: ({ row }) => (
          <span className="font-medium">{row.original.balance?.financial_type?.name ?? "—"}</span>
        ),
        size: 200,
        minSize: 150,
      },
      {
        id: "progress",
        header: () => <ColumnHeader label="Progress" />,
        cell: ({ row }) => (
          <div className="flex w-full min-w-0 items-center gap-2">
            <ProgressCell
              size="md"
              done={row.original.installment_number}
              total={row.original.total_installments}
              className="min-w-0 flex-1"
            />
            {row.original.is_last ? (
              <span className="shrink-0 text-xs text-label-tertiary">final</span>
            ) : null}
          </div>
        ),
        size: 220,
        minSize: 170,
        enableSorting: false,
      },
      {
        id: "remaining",
        header: () => <ColumnHeader label="Remaining" />,
        // What the account still owes after this one — `balance − target_balance`.
        cell: ({ row }) => (
          <span className="tabular-nums text-label-secondary">
            {row.original.balance?.remaining ? formatApMoney(row.original.balance.remaining) : "—"}
          </span>
        ),
        size: 140,
        minSize: 110,
      },
      {
        id: "amount",
        accessorKey: "amount",
        header: () => <ColumnHeader label="Amount" />,
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">{formatApMoney(row.original.amount)}</span>
        ),
        size: 130,
        minSize: 110,
      },
    ],
    [],
  );

  return (
    <div className="mt-4">
      <DataGridTable<InstallmentRead, unknown>
        tableId={`ap-add-installment-${dplUuid}`}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        enableSelection
        renderToolbarLeft={() => (
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={onBack}>
            <ArrowLeft className="mr-1.5 size-4" aria-hidden />
            Back to balances
          </Button>
        )}
        renderBulkActions={(selected, _table, { clearSelection }) => (
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            disabled={includeMutation.isPending}
            onClick={() => void add(selected, clearSelection)}
          >
            {includeMutation.isPending ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
            ) : null}
            Add to settlement ({selected.length})
          </Button>
        )}
        toolbarVariant="bar"
        compactLayout
      />
    </div>
  );
}
