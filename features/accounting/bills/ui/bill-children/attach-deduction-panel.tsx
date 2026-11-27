"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { ArrowLeft, Loader2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import type { AppAccountingBillsResponsesBillsBillDeductionRead as BillDeductionRead } from "@/shared/api/generated/models";

import { useBillUnbilledCandidatesQuery } from "../../hooks/use-bill-unbilled-candidates";
import { useAttachBillDeductionMutation } from "../../hooks/use-bill-deductions";
import { formatBillMoney, formatBillQty } from "../../lib/formatters";

export interface AttachDeductionPanelProps {
  billUuid: string;
  batchUuid: string;
  onAttached?: () => void;
  onBack: () => void;
}

/**
 * This bill's vendor's deductions still waiting for a bill — same picker as
 * `AttachLineItemPanel`, the deduction half of `GET /unbilled-candidates`.
 */
export function AttachDeductionPanel({
  billUuid,
  batchUuid,
  onAttached,
  onBack,
}: AttachDeductionPanelProps) {
  const { deductions, isLoading } = useBillUnbilledCandidatesQuery(billUuid);
  const attachMutation = useAttachBillDeductionMutation();

  const attach = async (rows: BillDeductionRead[], clear: () => void) => {
    if (!rows.length) return;
    try {
      for (const ded of rows) {
        await attachMutation.mutateAsync({ billUuid, batchUuid, dedUuid: ded.uuid });
      }
      showSuccessToast(
        rows.length === 1 ? "Deduction attached." : `${rows.length} deductions attached.`,
      );
      clear();
      onAttached?.();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const columns = useMemo<ColumnDef<BillDeductionRead>[]>(
    () => [
      {
        id: "deduction_type",
        header: "Type",
        accessorKey: "deduction_type",
        cell: ({ row }) => <span className="font-medium">{row.original.deduction_type}</span>,
        size: 200,
        minSize: 140,
      },
      {
        id: "financial_type",
        header: "Category",
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">
            {row.original.financial_type?.name ?? "—"}
          </span>
        ),
        size: 160,
        minSize: 120,
      },
      {
        id: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="tabular-nums">{formatBillMoney(row.original.amount)}</span>
        ),
        size: 120,
        minSize: 100,
      },
      {
        id: "quantity",
        header: "Qty",
        cell: ({ row }) => (
          <span className="tabular-nums">{formatBillQty(row.original.quantity)}</span>
        ),
        size: 90,
        minSize: 70,
      },
      {
        id: "total_amount",
        header: "Total",
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {formatBillMoney(row.original.total_amount)}
          </span>
        ),
        size: 120,
        minSize: 100,
      },
      {
        id: "description",
        header: "Description",
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">{row.original.description ?? "—"}</span>
        ),
        size: 200,
        minSize: 140,
      },
    ],
    [],
  );

  return (
    <div className="mt-4">
      <DataGridTable<BillDeductionRead, unknown>
        tableId={`bill-attach-deductions-${billUuid}`}
        columns={columns}
        data={deductions}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        enableSelection
        renderToolbarLeft={() => (
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={onBack}>
            <ArrowLeft className="mr-1.5 size-4" aria-hidden />
            Back to deductions
          </Button>
        )}
        renderBulkActions={(selected, _table, { clearSelection }) => (
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            disabled={attachMutation.isPending}
            onClick={() => void attach(selected, clearSelection)}
          >
            {attachMutation.isPending ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
            ) : null}
            Attach to this bill ({selected.length})
          </Button>
        )}
        toolbarVariant="bar"
        compactLayout
      />
    </div>
  );
}
