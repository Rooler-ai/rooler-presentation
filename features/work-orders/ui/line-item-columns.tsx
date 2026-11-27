"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { TableStatusDot } from "@/shared/ui";
import { getWorkOrderStatusInfo } from "../model/status-config";
import type { WorkOrderLineItemRow } from "../model/work-order-line-item-row";

export interface WorkOrderLineItemColumnsOptions {
  /** Opens the parent work order — the line has no detail page of its own. */
  onOpenWorkOrder: (uuid: string) => void;
}

const textCell = (value: string) => <span className="truncate text-sm">{value}</span>;

const numericCell = (value: string) => (
  <span className="w-full truncate text-right text-sm tabular-nums">{value}</span>
);

/**
 * Columns for the fleet-wide parts/labor list. No totals row — no page-level
 * list in this app carries one. The endpoint does return `totals` over the whole
 * filtered set (BAC-329 §5) should one ever be wanted.
 */
export function getWorkOrderLineItemColumns({
  onOpenWorkOrder,
}: WorkOrderLineItemColumnsOptions): ColumnDef<WorkOrderLineItemRow>[] {
  return [
    {
      id: "taskName",
      accessorKey: "taskName",
      enableHiding: false,
      header: "Task",
      cell: ({ row }) => (
        <span className="truncate text-sm font-medium">{row.original.taskName}</span>
      ),
      size: 240,
      minSize: 160,
    },
    {
      id: "lineKindLabel",
      accessorKey: "lineKindLabel",
      header: "Kind",
      cell: ({ row }) => textCell(row.original.lineKindLabel),
      size: 120,
      minSize: 90,
    },
    {
      id: "workOrderNumber",
      accessorKey: "workOrderNumber",
      header: "WO #",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onOpenWorkOrder(row.original.workOrderUuid)}
          className="block min-w-0 cursor-pointer truncate pr-2 text-left text-sm font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
        >
          {row.original.workOrderNumber}
        </button>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "workOrderStatus",
      accessorKey: "workOrderStatus",
      header: "WO status",
      cell: ({ row }) => {
        const info = getWorkOrderStatusInfo(row.original.workOrderStatus);
        return (
          <span className="flex min-w-0 items-center gap-1.5 text-sm">
            <TableStatusDot color={info.color} className="shrink-0" />
            <span className="truncate">{info.label}</span>
          </span>
        );
      },
      size: 150,
      minSize: 120,
    },
    {
      id: "workOrderTypeLabel",
      accessorKey: "workOrderTypeLabel",
      header: "WO type",
      cell: ({ row }) => textCell(row.original.workOrderTypeLabel),
      size: 170,
      minSize: 130,
    },
    {
      id: "truckNumber",
      accessorKey: "truckNumber",
      header: "Truck",
      cell: ({ row }) => textCell(row.original.truckNumber),
      size: 130,
      minSize: 100,
    },
    {
      id: "trailerNumber",
      accessorKey: "trailerNumber",
      header: "Trailer",
      cell: ({ row }) => textCell(row.original.trailerNumber),
      size: 130,
      minSize: 100,
    },
    {
      id: "driverName",
      accessorKey: "driverName",
      header: "Driver",
      cell: ({ row }) => textCell(row.original.driverName),
      size: 190,
      minSize: 150,
    },
    {
      id: "vendorName",
      accessorKey: "vendorName",
      header: "Vendor",
      cell: ({ row }) => textCell(row.original.vendorName),
      size: 190,
      minSize: 150,
    },
    {
      id: "partsCost",
      accessorKey: "partsCost",
      header: "Parts cost",
      cell: ({ row }) => numericCell(row.original.partsCost),
      size: 140,
      minSize: 110,
    },
    {
      id: "partsQty",
      accessorKey: "partsQty",
      header: "Qty",
      cell: ({ row }) => numericCell(row.original.partsQty),
      size: 100,
      minSize: 80,
    },
    {
      id: "laborCost",
      accessorKey: "laborCost",
      header: "Labor cost",
      cell: ({ row }) => numericCell(row.original.laborCost),
      size: 140,
      minSize: 110,
    },
    {
      id: "laborHours",
      accessorKey: "laborHours",
      header: "Hours",
      cell: ({ row }) => numericCell(row.original.laborHours),
      size: 100,
      minSize: 80,
    },
    {
      id: "totalAmount",
      accessorKey: "totalAmount",
      header: "Total",
      cell: ({ row }) => (
        <span className="w-full truncate text-right text-sm font-medium tabular-nums">
          {row.original.totalAmount}
        </span>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "scheduledOn",
      accessorKey: "scheduledOn",
      header: "Scheduled",
      cell: ({ row }) => textCell(row.original.scheduledOn),
      size: 150,
      minSize: 120,
    },
    {
      id: "dueDate",
      accessorKey: "dueDate",
      header: "Due",
      cell: ({ row }) => textCell(row.original.dueDate),
      size: 150,
      minSize: 120,
    },
    {
      id: "note",
      accessorKey: "note",
      header: "Note",
      cell: ({ row }) => textCell(row.original.note),
      size: 240,
      minSize: 160,
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => textCell(row.original.createdAt),
      size: 190,
      minSize: 150,
    },
  ];
}
