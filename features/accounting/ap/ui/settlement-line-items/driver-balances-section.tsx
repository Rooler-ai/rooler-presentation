"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Loader2, Plus } from "lucide-react";

import { getErrorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/components/button";
import { ProgressCell, showErrorToast, showSuccessToast } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { ChargeKind } from "@/shared/api/generated/models";

import {
  useChargeLinesByKindQuery,
  useExcludeChargeLineMutation,
} from "../../hooks/use-charge-lines";
import { formatApDate, formatApMoney } from "../../lib/formatters";
import { chargeLineTypeLabel, type ChargeLineRow } from "../../model/charge-line";
import { ColumnHeader } from "../column-header";
import { FooterLabel, FooterValue } from "./footer-cells";
import { AddInstallmentPanel } from "./add-installment-panel";
import type { SettlementLineSectionProps } from "./types";

/**
 * The balance installments **this settlement** is recovering.
 *
 * Read from `GET /charge-lines?kind=balance`, not from `/driver-balances`: that
 * one is the driver's whole standing ledger — every open account whether or not
 * this run touches it — which answers a different question and left the tab
 * disagreeing with the deductions the statement actually shows.
 *
 * Every row here is a real charge line on the settlement, so its amount is money
 * leaving this pay period, and the account it pays down travels with it.
 */
export function DriverBalancesSection({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  editable,
  heading,
  uncapped = false,
}: SettlementLineSectionProps) {
  // Same shape as the Trips section: the attached list and its picker are two
  // modes of one tab, not a dialog.
  const [mode, setMode] = useState<"attached" | "add">("attached");
  const { rows, isLoading } = useChargeLinesByKindQuery(dplUuid, ChargeKind.balance);
  const excludeMutation = useExcludeChargeLineMutation();

  /**
   * Excluded, not deleted. Both verbs roll the installment back to `pending`,
   * but "exclude" says what actually happens to the debt — it comes off this run
   * and the next one sweeps it. Deleting reads as gone when it is not.
   *
   * Refused (409) once the driver's payroll line is settled: detaching there
   * would strand the paydown with no line to reverse it. Recall it first.
   */
  const handleExclude = async (lines: ChargeLineRow[], clear: () => void) => {
    try {
      for (const line of lines) {
        await excludeMutation.mutateAsync({ dplUuid, payrollRunUuid, lineUuid: line.uuid });
      }
      showSuccessToast(
        lines.length === 1 ? "Installment excluded." : `${lines.length} installments excluded.`,
      );
      clear();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  // "$0.00" for an empty list, not a blank cell — the totals row of every table
  // in the Summary tab reads the same way, and a blank row looks broken.
  const total = useMemo(
    () => rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0).toFixed(2),
    [rows],
  );

  const columns = useMemo<ColumnDef<ChargeLineRow>[]>(
    () => [
      {
        id: "account",
        accessorFn: (row) => chargeLineTypeLabel(row) ?? "",
        header: () => <ColumnHeader label="Account" />,
        // A balance-recovery line carries `financial_type: null` on purpose — its
        // type would be category `balance`, which a charge line may not hold — so
        // the account that produced it is what names the row.
        cell: ({ row }) => (
          <span className="font-medium">{chargeLineTypeLabel(row.original) ?? "—"}</span>
        ),
        footer: () => (total != null ? <FooterLabel>Total</FooterLabel> : null),
        size: 180,
        minSize: 140,
      },
      {
        id: "description",
        accessorKey: "description",
        header: () => <ColumnHeader label="Description" />,
        cell: ({ row }) => (
          <span className="block truncate text-muted-foreground">
            {row.original.description ?? "—"}
          </span>
        ),
        size: 220,
        minSize: 150,
      },
      {
        id: "progress",
        header: () => <ColumnHeader label="Progress" />,
        // Same `ProgressCell` the driver-balances tables use, so an account reads
        // the same wherever you meet it. `installment_number` is this line's place
        // in the schedule — recomputed rather than fixed at creation, since the
        // pending tail resyncs when one is skipped ("3 of 5" becomes "3 of 4").
        cell: ({ row }) => {
          const { installmentNumber, installmentTotal, installmentIsLast } = row.original;
          if (installmentNumber == null || installmentTotal == null) {
            return <span className="text-muted-foreground">—</span>;
          }
          return (
            // `w-full` on the wrapper and `flex-1` on the cell: `ProgressCell`'s
            // bar is `flex-1` *inside itself*, so if the cell is left to shrink
            // to its content the bar collapses to nothing and only the `1/5`
            // label survives.
            <div className="flex w-full min-w-0 items-center gap-2">
              <ProgressCell
                size="md"
                done={installmentNumber}
                total={installmentTotal}
                className="min-w-0 flex-1"
              />
              {installmentIsLast ? (
                <span className="shrink-0 text-xs text-label-tertiary">final</span>
              ) : null}
            </div>
          );
        },
        size: 220,
        minSize: 170,
        enableSorting: false,
      },
      {
        id: "remaining",
        accessorKey: "balanceRemaining",
        header: () => <ColumnHeader label="Remaining" />,
        // `balance − target_balance`, floored at 0 — what the account still owes,
        // straight off the row rather than a second call.
        cell: ({ row }) => (
          <span className="tabular-nums text-label-secondary">
            {row.original.balanceRemaining === null
              ? "—"
              : formatApMoney(row.original.balanceRemaining)}
          </span>
        ),
        size: 140,
        minSize: 110,
      },
      {
        id: "realized",
        header: () => <ColumnHeader label="Paid" />,
        // An applied installment with no `realized_at` is committed to this
        // settlement but the money has not moved yet.
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {row.original.installmentRealizedAt
              ? formatApDate(row.original.installmentRealizedAt)
              : "Not yet"}
          </span>
        ),
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
      {
        id: "amount",
        accessorKey: "amount",
        header: () => <ColumnHeader label="Amount" />,
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">{formatApMoney(row.original.amount)}</span>
        ),
        footer: () => (total != null ? <FooterValue>{formatApMoney(total)}</FooterValue> : null),
        size: 130,
        minSize: 110,
      },
    ],
    [total],
  );

  if (editable && mode === "add") {
    return (
      <AddInstallmentPanel
        dplUuid={dplUuid}
        driverUuid={driverUuid}
        payrollRunUuid={payrollRunUuid}
        onAdded={() => setMode("attached")}
        onBack={() => setMode("attached")}
      />
    );
  }

  return (
    <div className="mt-4">
      <DataGridTable<ChargeLineRow, unknown>
        tableId={`ap-settlement-balances-${dplUuid}`}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        enableSelection={editable}
        renderToolbarAfterSettings={
          editable ? (
            <Button type="button" variant="outline" className="h-9" onClick={() => setMode("add")}>
              <Plus className="mr-1.5 size-4" aria-hidden />
              Add installment
            </Button>
          ) : undefined
        }
        renderBulkActions={(selected, _table, { clearSelection }) => (
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            disabled={excludeMutation.isPending}
            onClick={() => void handleExclude(selected, clearSelection)}
          >
            {excludeMutation.isPending ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
            ) : null}
            Exclude from this run ({selected.length})
          </Button>
        )}
        toolbarVariant="bar"
        renderToolbarLeft={heading ? () => heading : undefined}
        autoHeight={uncapped}
        compactLayout
      />
    </div>
  );
}
