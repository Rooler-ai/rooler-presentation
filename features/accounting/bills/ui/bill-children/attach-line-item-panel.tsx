"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { ArrowLeft, Loader2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import type { AppAccountingBillsResponsesBillsBillLineItemRead as BillLineItemRead } from "@/shared/api/generated/models";

import { useBillUnbilledCandidatesQuery } from "../../hooks/use-bill-unbilled-candidates";
import { useAttachBillLineItemMutation } from "../../hooks/use-bill-line-items";
import { formatBillMoney, formatBillQty } from "../../lib/formatters";

export interface AttachLineItemPanelProps {
  billUuid: string;
  batchUuid: string;
  onAttached?: () => void;
  onBack: () => void;
}

/**
 * This bill's vendor's line items still waiting for a bill — raised by a work
 * order/claim/inspection compensation before this bill existed, or detached
 * back out of another one. Picking one here is the selective counterpart of
 * the automatic all-or-nothing sweep: by the time an operator wants a row on
 * a *specific* bill, the sweep has usually already put it somewhere.
 */
export function AttachLineItemPanel({
  billUuid,
  batchUuid,
  onAttached,
  onBack,
}: AttachLineItemPanelProps) {
  const { lineItems, isLoading } = useBillUnbilledCandidatesQuery(billUuid);
  const attachMutation = useAttachBillLineItemMutation();

  const attach = async (items: BillLineItemRead[], clear: () => void) => {
    if (!items.length) return;
    try {
      for (const item of items) {
        await attachMutation.mutateAsync({ billUuid, batchUuid, itemUuid: item.uuid });
      }
      showSuccessToast(
        items.length === 1 ? "Line item attached." : `${items.length} line items attached.`,
      );
      clear();
      onAttached?.();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const columns = useMemo<ColumnDef<BillLineItemRead>[]>(
    () => [
      {
        id: "nature",
        header: "Nature",
        accessorKey: "nature",
        cell: ({ row }) => <span className="font-medium">{row.original.nature}</span>,
        size: 200,
        minSize: 150,
      },
      {
        id: "financial_type",
        header: "Type",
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
        id: "category_tag",
        header: "Category",
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">{row.original.category_tag ?? "—"}</span>
        ),
        size: 150,
        minSize: 110,
      },
    ],
    [],
  );

  return (
    <div className="mt-4">
      <DataGridTable<BillLineItemRead, unknown>
        tableId={`bill-attach-line-items-${billUuid}`}
        columns={columns}
        data={lineItems}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        enableSelection
        renderToolbarLeft={() => (
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={onBack}>
            <ArrowLeft className="mr-1.5 size-4" aria-hidden />
            Back to line items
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
