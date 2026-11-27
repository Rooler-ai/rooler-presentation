"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { companyColumn } from "@/shared/ui";

import { Badge } from "@/shared/ui/components/badge";
import type { InspectionReportRow } from "@/shared/api/generated/models";

import { formatDate, formatLocation, formatMoney } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

const driversLabel = (row: InspectionReportRow): string | null => {
  const names = [row.first_driver?.full_name, row.second_driver?.full_name].filter(Boolean);
  return names.length > 0 ? names.join(", ") : null;
};

export function getDotInspectionsReportColumns({
  showCompany = false,
}: {
  /** Adds the Company column after the first one — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
} = {}): ColumnDef<InspectionReportRow>[] {
  const columns: ColumnDef<InspectionReportRow>[] = [
    {
      id: "report_number",
      accessorKey: "report_number",
      header: "Report #",
      cell: ({ row }) =>
        row.original.report_number ? (
          <span className="truncate font-medium">{row.original.report_number}</span>
        ) : (
          <Empty />
        ),
      size: 140,
      minSize: 110,
    },
    {
      id: "inspection_date",
      accessorKey: "inspection_date",
      header: "Inspection date",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDate(row.original.inspection_date)}
        </span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "drivers",
      header: "Driver(s)",
      cell: ({ row }) => {
        const label = driversLabel(row.original);
        return label ? <span className="truncate">{label}</span> : <Empty />;
      },
      size: 200,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "truck",
      accessorFn: (row) => row.truck?.truck_number,
      header: "Truck",
      cell: ({ row }) =>
        row.original.truck?.truck_number ? (
          <span className="truncate">{row.original.truck.truck_number}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "trailer",
      accessorFn: (row) => row.trailer?.trailer_number,
      header: "Trailer",
      cell: ({ row }) =>
        row.original.trailer?.trailer_number ? (
          <span className="truncate">{row.original.trailer.trailer_number}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "type",
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => <span className="truncate capitalize">{row.original.type}</span>,
      size: 130,
      minSize: 100,
    },
    {
      // Same interim rule as the inspections list: the backend dropped
      // `status`, so settlement stands in for one.
      id: "status",
      accessorKey: "is_settled",
      header: "Status",
      cell: ({ row }) => (
        <span className="truncate">{row.original.is_settled ? "Closed" : "Open"}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "inspection_level_label",
      accessorKey: "inspection_level_label",
      header: "Level",
      cell: ({ row }) =>
        row.original.inspection_level_label ? (
          <span className="truncate">{row.original.inspection_level_label}</span>
        ) : (
          <Empty />
        ),
      size: 160,
      minSize: 120,
    },
    {
      id: "location",
      header: "Location",
      cell: ({ row }) => (
        <span className="truncate">
          {formatLocation(row.original.city, row.original.state, row.original.location)}
        </span>
      ),
      size: 160,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "out_of_service",
      accessorKey: "out_of_service",
      header: "Out of service",
      cell: ({ row }) =>
        row.original.out_of_service ? (
          <Badge variant="destructive">Yes</Badge>
        ) : (
          <span className="text-label-secondary">No</span>
        ),
      size: 130,
      minSize: 110,
    },
    {
      id: "violation_count",
      accessorKey: "violation_count",
      header: "Violations",
      cell: ({ row }) => <span className="tabular-nums">{row.original.violation_count ?? 0}</span>,
      size: 110,
      minSize: 90,
    },
    {
      id: "total_fine_amount",
      accessorKey: "total_fine_amount",
      header: "Fine amount",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.total_fine_amount)}</span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "total",
      accessorKey: "total",
      header: "Total",
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.total)}</span>,
      size: 130,
      minSize: 100,
      meta: { grow: true },
    },
  ];
  // Several companies selected: whose row it is, right after the row's id.
  if (showCompany)
    columns.splice(
      1,
      0,
      companyColumn<InspectionReportRow>((row) => row.company),
    );
  return columns;
}
