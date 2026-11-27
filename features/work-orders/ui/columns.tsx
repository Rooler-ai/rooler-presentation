"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { MoreHorizontal, Paperclip, Pencil, Trash2 } from "lucide-react";

import { companyColumn, OutlineStatusBadge, TableStatusDot } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { StatusSelector } from "@/shared/ui/status-selector";
import {
  getWorkOrderPaymentStatusInfo,
  WORK_ORDER_PRIORITY_CONFIG,
  WORK_ORDER_STATUS_CONFIG,
  type StatusConfigEntry,
} from "../model/status-config";
import type { WorkOrderRow } from "../model/work-order-row";

export interface WorkOrderColumnsOptions {
  /** `work_order:update` — without it status/priority render as read-only pills. */
  canUpdate: boolean;
  onOpenWorkOrder: (uuid: string) => void;
  onChangeStatus: (uuid: string, status: string) => void;
  /** Severity is operator-set, so the list edits it in place as it does status. */
  onChangePriority: (uuid: string, priority: string) => void;
  /** Row menu → Delete. Omitted by hosts that embed the list read-only. */
  onDeleteWorkOrder?: (row: WorkOrderRow) => void;
  /** Disables the row menu while a mutation is in flight. */
  isMutating?: boolean;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

/** Plain text cell — the row mapper already fills blanks with "—". */
const textCell = (value: string) => <span className="truncate text-sm">{value}</span>;

/** Right-aligned figures — money and odometer read down the column. */
const numericCell = (value: string) => (
  <span className="w-full truncate text-right text-sm tabular-nums">{value}</span>
);

/** Dot + label, the read-only twin of the status cell's selector. */
const pillCell = (entry: StatusConfigEntry | null) =>
  entry ? (
    <span className="flex min-w-0 items-center gap-1.5 text-sm">
      <TableStatusDot color={entry.color} className="shrink-0" />
      <span className="truncate">{entry.label}</span>
    </span>
  ) : (
    <span className="text-sm text-label-secondary">—</span>
  );

/**
 * Every column the work orders list can draw. All of them ship visible: the
 * grid's settings menu hides what a given user doesn't want, and that choice is
 * stored per `tableId`, so a narrower default would just hide data the API
 * already paid for.
 */
export function getWorkOrderColumns({
  canUpdate,
  onOpenWorkOrder,
  onChangeStatus,
  onChangePriority,
  onDeleteWorkOrder,
  isMutating = false,
  showCompany = false,
}: WorkOrderColumnsOptions): ColumnDef<WorkOrderRow>[] {
  return [
    {
      id: "workOrderNumber",
      accessorKey: "workOrderNumber",
      enableHiding: false,
      header: "WO #",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onOpenWorkOrder(row.original.uuid)}
          // The work order is what this table is about, so its number is the
          // click target rather than an affordance beside it — the same link
          // treatment the trucks and drivers lists use.
          className="block min-w-0 cursor-pointer truncate pr-2 text-left text-sm font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
        >
          {row.original.workOrderNumber}
        </button>
      ),
      size: 160,
      minSize: 130,
    },
    ...(showCompany ? [companyColumn<WorkOrderRow>((row) => row.company)] : []),
    {
      id: "typeLabel",
      accessorKey: "typeLabel",
      header: "Type",
      cell: ({ row }) => textCell(row.original.typeLabel),
      size: 180,
      minSize: 140,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) =>
        canUpdate ? (
          <StatusSelector
            value={row.original.status}
            onChange={(status: string) => onChangeStatus(row.original.uuid, status)}
            options={[...WORK_ORDER_STATUS_CONFIG]}
          />
        ) : (
          pillCell(WORK_ORDER_STATUS_CONFIG.find((s) => s.value === row.original.status) ?? null)
        ),
      size: 180,
      minSize: 150,
    },
    {
      // Severity, so an emergency breakdown reads apart from a routine repair.
      // Sorting it is the endpoint's job — `priority:desc` is severity order,
      // not alphabetical, which would bury `critical` under `medium`.
      id: "priority",
      accessorKey: "priority",
      header: "Priority",
      cell: ({ row }) =>
        canUpdate ? (
          <StatusSelector
            value={row.original.priority}
            onChange={(priority: string) => onChangePriority(row.original.uuid, priority)}
            options={[...WORK_ORDER_PRIORITY_CONFIG]}
            placeholder="Not set"
          />
        ) : (
          pillCell(
            WORK_ORDER_PRIORITY_CONFIG.find((p) => p.value === row.original.priority) ?? null,
          )
        ),
      size: 160,
      minSize: 130,
    },
    {
      id: "vendorName",
      accessorKey: "vendorName",
      header: "Vendor",
      cell: ({ row }) => textCell(row.original.vendorName),
      size: 200,
      minSize: 160,
    },
    {
      id: "truckNumber",
      accessorKey: "truckNumber",
      header: "Truck",
      cell: ({ row }) => textCell(row.original.truckNumber),
      size: 140,
      minSize: 110,
    },
    {
      id: "trailerNumber",
      accessorKey: "trailerNumber",
      header: "Trailer",
      cell: ({ row }) => textCell(row.original.trailerNumber),
      size: 140,
      minSize: 110,
    },
    {
      id: "driverName",
      accessorKey: "driverName",
      header: "Driver",
      cell: ({ row }) => textCell(row.original.driverName),
      size: 200,
      minSize: 150,
    },
    {
      id: "secondaryDriverName",
      accessorKey: "secondaryDriverName",
      header: "Co-driver",
      cell: ({ row }) => textCell(row.original.secondaryDriverName),
      size: 200,
      minSize: 150,
    },
    {
      id: "assigneeName",
      accessorKey: "assigneeName",
      header: "Assignee",
      cell: ({ row }) => textCell(row.original.assigneeName),
      size: 200,
      minSize: 160,
    },
    {
      id: "procedureName",
      accessorKey: "procedureName",
      header: "Procedure",
      cell: ({ row }) => textCell(row.original.procedureName),
      size: 200,
      minSize: 150,
    },
    {
      id: "location",
      accessorKey: "location",
      header: "Location",
      cell: ({ row }) => textCell(row.original.location),
      size: 220,
      minSize: 160,
    },
    {
      id: "odometer",
      accessorKey: "odometer",
      header: "Odometer",
      cell: ({ row }) => numericCell(row.original.odometer),
      size: 140,
      minSize: 110,
    },
    {
      id: "invoiceId",
      accessorKey: "invoiceId",
      header: "Invoice #",
      cell: ({ row }) => textCell(row.original.invoiceId),
      size: 160,
      minSize: 120,
    },
    {
      // Indicator only — the files themselves live on the detail page.
      id: "filesCount",
      accessorKey: "filesCount",
      header: "Files",
      cell: ({ row }) =>
        row.original.filesCount > 0 ? (
          <span className="flex items-center gap-1.5 text-sm">
            <Paperclip className="size-3.5 shrink-0 opacity-60" />
            {row.original.filesCount}
          </span>
        ) : (
          <span className="text-sm text-label-secondary">—</span>
        ),
      size: 110,
      minSize: 90,
    },
    {
      id: "referenceNumber",
      accessorKey: "referenceNumber",
      header: "Reference #",
      cell: ({ row }) => textCell(row.original.referenceNumber),
      size: 160,
      minSize: 120,
    },
    {
      id: "paymentMethod",
      accessorKey: "paymentMethod",
      header: "Payment method",
      cell: ({ row }) => textCell(row.original.paymentMethod),
      size: 170,
      minSize: 130,
    },
    {
      // Whether the money moved — `paymentMethod` above is how it moves.
      id: "paymentStatus",
      accessorKey: "paymentStatus",
      header: "Payment status",
      cell: ({ row }) => pillCell(getWorkOrderPaymentStatusInfo(row.original.paymentStatus)),
      size: 160,
      minSize: 130,
    },
    {
      id: "billReference",
      accessorKey: "billReference",
      header: "Bill",
      cell: ({ row }) => textCell(row.original.billReference),
      size: 160,
      minSize: 120,
    },
    {
      id: "totalParts",
      accessorKey: "totalParts",
      header: "Parts",
      cell: ({ row }) => numericCell(row.original.totalParts),
      size: 140,
      minSize: 110,
    },
    {
      id: "totalLabor",
      accessorKey: "totalLabor",
      header: "Labor",
      cell: ({ row }) => numericCell(row.original.totalLabor),
      size: 140,
      minSize: 110,
    },
    {
      id: "subtotal",
      accessorKey: "subtotal",
      header: "Subtotal",
      cell: ({ row }) => numericCell(row.original.subtotal),
      size: 140,
      minSize: 110,
    },
    {
      id: "taxAmount",
      accessorKey: "taxAmount",
      header: "Tax",
      cell: ({ row }) => numericCell(row.original.taxAmount),
      size: 130,
      minSize: 100,
    },
    {
      id: "feeAmount",
      accessorKey: "feeAmount",
      header: "Fee",
      cell: ({ row }) => numericCell(row.original.feeAmount),
      size: 130,
      minSize: 100,
    },
    {
      id: "totalCost",
      accessorKey: "totalCost",
      header: "Total",
      cell: ({ row }) => (
        <span className="w-full truncate text-right text-sm font-medium tabular-nums">
          {row.original.totalCost}
        </span>
      ),
      size: 150,
      minSize: 120,
    },
    {
      id: "scheduledOn",
      accessorKey: "scheduledOn",
      header: "Scheduled",
      cell: ({ row }) => <span className="text-sm">{row.original.scheduledOn}</span>,
      size: 150,
      minSize: 130,
    },
    {
      id: "dueDate",
      accessorKey: "dueDate",
      header: "Due",
      cell: ({ row }) => <span className="text-sm">{row.original.dueDate}</span>,
      size: 150,
      minSize: 130,
    },
    {
      id: "completedAt",
      accessorKey: "completedAt",
      header: "Completed",
      cell: ({ row }) => textCell(row.original.completedAt),
      size: 190,
      minSize: 150,
    },
    {
      id: "checkedInAt",
      accessorKey: "checkedInAt",
      header: "Checked in",
      cell: ({ row }) => textCell(row.original.checkedInAt),
      size: 190,
      minSize: 150,
    },
    {
      // The shop's own check-out — related to Completed above, but not the
      // same event: a work order can complete without ever being checked out.
      id: "checkedOutAt",
      accessorKey: "checkedOutAt",
      header: "Checked out",
      cell: ({ row }) => textCell(row.original.checkedOutAt),
      size: 190,
      minSize: 150,
    },
    {
      id: "isApproved",
      accessorKey: "isApproved",
      header: "Approved",
      cell: ({ row }) =>
        row.original.isApproved ? (
          <OutlineStatusBadge label="Approved" className="text-accent-green" showCheck />
        ) : (
          <span className="text-sm text-label-secondary">—</span>
        ),
      size: 140,
      minSize: 120,
    },
    {
      id: "approvedByName",
      accessorKey: "approvedByName",
      header: "Approved by",
      cell: ({ row }) => textCell(row.original.approvedByName),
      size: 190,
      minSize: 150,
    },
    {
      id: "approvedAt",
      accessorKey: "approvedAt",
      header: "Approved at",
      cell: ({ row }) => textCell(row.original.approvedAt),
      size: 190,
      minSize: 150,
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => textCell(row.original.createdAt),
      size: 190,
      minSize: 150,
    },
    {
      id: "updatedAt",
      accessorKey: "updatedAt",
      header: "Updated",
      cell: ({ row }) => textCell(row.original.updatedAt),
      size: 190,
      minSize: 150,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                disabled={isMutating}
                aria-label="Row actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onSelect={() => onOpenWorkOrder(row.original.uuid)}>
                <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
              </DropdownMenuItem>
              {onDeleteWorkOrder ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => onDeleteWorkOrder(row.original)}
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
