"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { TripReportRow } from "@/shared/api/generated/models";

import { formatDate, formatMiles, formatMoney, formatRpm, formatWaypoint } from "../lib/formatters";
import { companyColumn, DispatcherPageLink } from "@/shared/ui";

const Empty = () => <span className="text-label-tertiary">—</span>;

const driversLabel = (row: TripReportRow): string | null =>
  row.drivers && row.drivers.length > 0 ? row.drivers.map((d) => d.name).join(", ") : null;

export function getTripsReportColumns({
  showCompany = false,
}: {
  /** Adds the Company column after the first one — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
} = {}): ColumnDef<TripReportRow>[] {
  const columns: ColumnDef<TripReportRow>[] = [
    {
      id: "internal_id",
      accessorKey: "internal_id",
      header: "Load #",
      cell: ({ row }) => <span className="truncate font-medium">{row.original.internal_id}</span>,
      size: 130,
      minSize: 100,
    },
    {
      id: "effective_status",
      accessorFn: (row) => row.effective_status ?? row.status,
      header: "Status",
      cell: ({ row }) => (
        <span className="truncate capitalize">
          {row.original.effective_status ?? row.original.status}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "broker",
      accessorFn: (row) => row.broker?.name,
      header: "Customer",
      cell: ({ row }) =>
        row.original.broker ? (
          <span className="truncate">{row.original.broker.name}</span>
        ) : (
          <Empty />
        ),
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "dispatcher",
      accessorFn: (row) => row.dispatcher?.user.full_name,
      header: "Dispatcher",
      cell: ({ row }) => {
        const dispatcher = row.original.dispatcher;
        return dispatcher?.user.full_name ? (
          <DispatcherPageLink
            dispatcherUuid={dispatcher.uuid}
            name={dispatcher.user.full_name}
            className="truncate"
          />
        ) : (
          <Empty />
        );
      },
      size: 150,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "drivers",
      header: "Drivers",
      cell: ({ row }) => {
        const label = driversLabel(row.original);
        return label ? <span className="truncate">{label}</span> : <Empty />;
      },
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "truck_number",
      accessorKey: "truck_number",
      header: "Truck",
      cell: ({ row }) =>
        row.original.truck_number ? (
          <span className="truncate">{row.original.truck_number}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 90,
    },
    {
      id: "trailer_number",
      accessorKey: "trailer_number",
      header: "Trailer",
      cell: ({ row }) =>
        row.original.trailer_number ? (
          <span className="truncate">{row.original.trailer_number}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 90,
    },
    {
      id: "first_waypoint",
      header: "First pickup",
      cell: ({ row }) => (
        <span className="truncate">{formatWaypoint(row.original.first_waypoint)}</span>
      ),
      size: 200,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "first_pickup_date",
      accessorKey: "first_pickup_date",
      header: "Pickup date",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDate(row.original.first_pickup_date)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "last_waypoint",
      header: "Last delivery",
      cell: ({ row }) => (
        <span className="truncate">{formatWaypoint(row.original.last_waypoint)}</span>
      ),
      size: 200,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "last_delivery_date",
      accessorKey: "last_delivery_date",
      header: "Delivery date",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDate(row.original.last_delivery_date)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "rate",
      accessorKey: "rate",
      header: "Rate",
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.rate)}</span>,
      size: 120,
      minSize: 100,
    },
    {
      id: "total_miles",
      accessorKey: "total_miles",
      header: "Miles",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMiles(row.original.total_miles)}</span>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "rpm",
      accessorKey: "rpm",
      header: "RPM",
      cell: ({ row }) => <span className="tabular-nums">{formatRpm(row.original.rpm)}</span>,
      size: 100,
      minSize: 80,
    },
    {
      id: "driver_pay",
      accessorKey: "driver_pay",
      header: "Driver pay",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatMoney(row.original.driver_pay)}</span>
      ),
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
      companyColumn<TripReportRow>((row) => row.company),
    );
  return columns;
}
