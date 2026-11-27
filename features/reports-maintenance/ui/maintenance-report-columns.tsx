"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { companyColumn } from "@/shared/ui";

import type { WorkOrderRead } from "@/shared/api/generated/models";

import { formatDate, formatMiles, formatMoney } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

export function getMaintenanceReportColumns({
  showCompany = false,
}: {
  /** Adds the Company column after the first one — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
} = {}): ColumnDef<WorkOrderRead>[] {
  const columns: ColumnDef<WorkOrderRead>[] = [
    {
      id: "work_order_number",
      accessorKey: "work_order_number",
      header: "WO #",
      cell: ({ row }) =>
        row.original.work_order_number ? (
          <span className="truncate font-medium">{row.original.work_order_number}</span>
        ) : (
          <Empty />
        ),
      size: 120,
      minSize: 100,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <span className="truncate capitalize">{row.original.status}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "work_order_type",
      accessorKey: "work_order_type",
      header: "Type",
      cell: ({ row }) =>
        row.original.work_order_type ? (
          <span className="truncate capitalize">{row.original.work_order_type}</span>
        ) : (
          <Empty />
        ),
      size: 150,
      minSize: 110,
    },
    {
      id: "driver",
      accessorFn: (row) => row.driver?.full_name,
      header: "Driver",
      cell: ({ row }) => {
        const name = row.original.driver?.full_name;
        return name ? <span className="truncate">{name}</span> : <Empty />;
      },
      size: 160,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "truck",
      accessorFn: (row) => row.truck?.truck_number,
      header: "Truck",
      cell: ({ row }) => {
        const truckNumber = row.original.truck?.truck_number;
        return truckNumber ? <span className="truncate">{truckNumber}</span> : <Empty />;
      },
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "trailer",
      accessorFn: (row) => row.trailer?.trailer_number,
      header: "Trailer",
      cell: ({ row }) => {
        const trailerNumber = row.original.trailer?.trailer_number;
        return trailerNumber ? <span className="truncate">{trailerNumber}</span> : <Empty />;
      },
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "vendor",
      accessorFn: (row) => row.vendor?.name,
      header: "Vendor",
      cell: ({ row }) => {
        const vendorName = row.original.vendor?.name;
        return vendorName ? <span className="truncate">{vendorName}</span> : <Empty />;
      },
      size: 160,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "scheduled_on",
      accessorKey: "scheduled_on",
      header: "Scheduled",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDate(row.original.scheduled_on)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "due_date",
      accessorKey: "due_date",
      header: "Due",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">{formatDate(row.original.due_date)}</span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "odometer",
      accessorKey: "odometer",
      header: "Odometer",
      cell: ({ row }) => <span className="tabular-nums">{formatMiles(row.original.odometer)}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "total_parts",
      accessorKey: "total_parts",
      header: "Parts",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.total_parts)}</span>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "total_labor",
      accessorKey: "total_labor",
      header: "Labor",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.total_labor)}</span>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "total_cost",
      accessorKey: "total_cost",
      header: "Total cost",
      cell: ({ row }) => (
        <span className="tabular-nums font-medium">{formatMoney(row.original.total_cost)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "is_approved",
      accessorKey: "is_approved",
      header: "Approved",
      cell: ({ row }) => (
        <span className="truncate">{row.original.is_approved ? "Yes" : "No"}</span>
      ),
      size: 100,
      minSize: 90,
      meta: { grow: true },
    },
  ];
  // Several companies selected: whose row it is, right after the row's id.
  if (showCompany)
    columns.splice(
      1,
      0,
      companyColumn<WorkOrderRead>((row) => row.company),
    );
  return columns;
}
