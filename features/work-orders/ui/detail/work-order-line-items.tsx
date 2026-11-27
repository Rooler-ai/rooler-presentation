"use client";

import { useMemo } from "react";

import { DataGridTable } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { formatWoMoney } from "../../lib/formatters";
import type { WorkOrderLineItemListRead } from "../../model/types";

const KIND_LABEL: Record<string, string> = {
  parts: "Parts",
  labor: "Labor",
  shop_supply: "Shop Supply",
};

const dash = (v: string | null | undefined) => (v && v.trim() !== "" ? v : "—");

/**
 * Read-only line-items grid of the work order page (Figma 6564:144641): Task ·
 * Kind · Parts · Parts Qty · Labor · Labor Hrs · Total on the shared
 * `DataGridTable`, sized to its rows. The order's totals are the section's
 * chip row (`WorkOrderLineItemTotals`), not a footer here.
 */
export function WorkOrderLineItemsTable({
  lineItems,
  isLoading,
}: {
  lineItems: WorkOrderLineItemListRead[];
  isLoading?: boolean;
}) {
  const columns = useMemo<ColumnDef<WorkOrderLineItemListRead>[]>(
    () => [
      {
        id: "task",
        accessorKey: "task_name",
        header: () => <span>Task</span>,
        cell: ({ row }) => <span className="font-medium">{dash(row.original.task_name)}</span>,
        size: 400,
        minSize: 200,
      },
      {
        id: "kind",
        accessorKey: "line_kind",
        header: () => <span>Kind</span>,
        cell: ({ row }) => {
          const kind = row.original.line_kind;
          return <span>{kind ? (KIND_LABEL[kind] ?? kind) : "—"}</span>;
        },
        size: 130,
        minSize: 100,
      },
      {
        id: "parts",
        accessorKey: "parts_cost",
        header: () => <span>Parts</span>,
        cell: ({ row }) => (
          <span className="tabular-nums">{formatWoMoney(row.original.parts_cost)}</span>
        ),
        size: 130,
        minSize: 100,
      },
      {
        id: "parts_qty",
        accessorKey: "parts_qty",
        header: () => <span>Parts Qty</span>,
        cell: ({ row }) => <span className="tabular-nums">{row.original.parts_qty}</span>,
        size: 130,
        minSize: 100,
      },
      {
        id: "labor",
        accessorKey: "labor_cost",
        header: () => <span>Labor</span>,
        cell: ({ row }) => (
          <span className="tabular-nums">{formatWoMoney(row.original.labor_cost)}</span>
        ),
        size: 130,
        minSize: 100,
      },
      {
        id: "labor_hours",
        accessorKey: "labor_hours",
        header: () => <span>Labor Hrs</span>,
        cell: ({ row }) => <span className="tabular-nums">{row.original.labor_hours}</span>,
        size: 130,
        minSize: 100,
      },
      {
        id: "total",
        accessorKey: "total_amount",
        header: () => <span>Total</span>,
        cell: ({ row }) => (
          <span className="tabular-nums">{formatWoMoney(row.original.total_amount)}</span>
        ),
        size: 130,
        minSize: 100,
      },
    ],
    [],
  );

  return (
    <DataGridTable
      tableId="work-order-line-items"
      columns={columns}
      data={lineItems}
      getRowId={(row) => row.uuid}
      isLoading={isLoading}
      renderToolbar={() => null}
      compactLayout
      autoHeight
      virtualized={false}
      estimatedRowHeight={44}
      enableUserColumnPinLeft={false}
      enableUserColumnPinRight={false}
      emptyState="No line items yet."
    />
  );
}
