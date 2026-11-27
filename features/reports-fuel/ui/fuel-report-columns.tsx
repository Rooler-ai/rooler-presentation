"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { companyColumn } from "@/shared/ui";

import { FUEL_CARD_NETWORK_LABELS, FUEL_PRODUCT_LABELS } from "@/entities/fuel";
import type { FuelTransactionRead } from "@/shared/api/generated/models";

import { formatDate, formatGallons, formatMoney } from "../lib/formatters";

const Empty = () => <span className="text-label-tertiary">—</span>;

const stationLine = (txn: FuelTransactionRead): string => {
  const location = [txn.city, txn.state].filter(Boolean).join(", ");
  if (txn.station_name && location) return `${txn.station_name} — ${location}`;
  return txn.station_name || location || "—";
};

/** Sortable numeric value behind a decimal-string money field. */
const numeric = (value: string | null | undefined): number | null =>
  value === null || value === undefined || value === "" || Number.isNaN(Number(value))
    ? null
    : Number(value);

export function getFuelReportColumns({
  showCompany = false,
}: {
  /** Adds the Company column after the first one — pass `useShowCompanyColumn()`. */
  showCompany?: boolean;
} = {}): ColumnDef<FuelTransactionRead>[] {
  /** One money field, formatted in the row's own currency. */
  const moneyColumn = (
    id: string,
    label: string,
    pick: (txn: FuelTransactionRead) => string | null | undefined,
  ): ColumnDef<FuelTransactionRead> => ({
    id,
    accessorFn: (txn) => numeric(pick(txn)),
    header: label,
    cell: ({ row }) => (
      <span className="tabular-nums">{formatMoney(pick(row.original), row.original.currency)}</span>
    ),
    size: 130,
    minSize: 100,
  });

  const columns: ColumnDef<FuelTransactionRead>[] = [
    {
      id: "transaction_at",
      accessorKey: "transaction_at",
      header: "Date",
      cell: ({ row }) => (
        <span className="truncate font-medium">
          {formatDate(row.original.transaction_at ?? row.original.post_date)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "driver",
      header: "Driver",
      cell: ({ row }) =>
        row.original.driver ? (
          <span className="truncate">{row.original.driver.full_name ?? "Driver"}</span>
        ) : (
          <Empty />
        ),
      size: 170,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "truck",
      header: "Truck",
      cell: ({ row }) =>
        row.original.truck ? (
          <span className="truncate">{row.original.truck.truck_number ?? "—"}</span>
        ) : (
          <Empty />
        ),
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "station",
      header: "Station",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">{stationLine(row.original)}</span>
      ),
      size: 220,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "product",
      accessorKey: "product",
      header: "Product",
      cell: ({ row }) => FUEL_PRODUCT_LABELS[row.original.product] ?? row.original.product,
      size: 140,
      minSize: 100,
    },
    {
      id: "quantity",
      accessorFn: (txn) => numeric(txn.quantity),
      header: "Qty",
      cell: ({ row }) => (
        <span className="tabular-nums">{formatGallons(row.original.quantity)}</span>
      ),
      size: 100,
      minSize: 90,
    },
    moneyColumn("unit_price", "$ / gal", (txn) => txn.unit_price),
    moneyColumn("net_amount", "Net amount", (txn) => txn.net_amount),
    moneyColumn("retail_amount", "Pump total", (txn) => txn.retail_amount),
    moneyColumn("discount_amount", "Discount", (txn) => txn.discount_amount),
    moneyColumn("fee_amount", "Fees", (txn) => txn.fee_amount),
    moneyColumn("misc_amount", "Misc", (txn) => txn.misc_amount),
    {
      id: "provider",
      accessorKey: "provider",
      header: "Network",
      cell: ({ row }) => FUEL_CARD_NETWORK_LABELS[row.original.provider] ?? row.original.provider,
      size: 130,
      minSize: 100,
    },
    {
      id: "card_number",
      accessorKey: "card_number",
      header: "Card",
      cell: ({ row }) => (
        <span className="truncate font-mono text-sm">{row.original.card_number}</span>
      ),
      size: 170,
      minSize: 130,
    },
    {
      id: "post_date",
      accessorKey: "post_date",
      header: "Posted",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">{formatDate(row.original.post_date)}</span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "odometer",
      accessorKey: "odometer",
      header: "Odometer",
      cell: ({ row }) =>
        row.original.odometer != null ? (
          <span className="tabular-nums">{row.original.odometer.toLocaleString("en-US")}</span>
        ) : (
          <Empty />
        ),
      size: 120,
      minSize: 90,
      meta: { grow: true },
    },
  ];
  // Several companies selected: whose row it is, right after the row's id.
  if (showCompany)
    columns.splice(
      1,
      0,
      companyColumn<FuelTransactionRead>((row) => row.company),
    );
  return columns;
}
