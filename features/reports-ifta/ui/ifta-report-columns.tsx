"use client";

import { companyColumn } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import {
  formatCount,
  formatGallons,
  formatMiles,
  formatMoney,
  formatPricePerGallon,
  formatSharePct,
} from "../lib/formatters";
import type { IftaCompanyTotals } from "../lib/ifta-company-totals";
import type { IftaStateLine } from "../lib/ifta-report-totals";

const num = (text: string) => <span className="tabular-nums">{text}</span>;

/**
 * Fuel by jurisdiction. The name column takes the leftover width — a figure
 * column stretched to fill a wide table reads as empty space.
 */
export function getIftaStateColumns(): ColumnDef<IftaStateLine>[] {
  return [
    {
      id: "state",
      accessorKey: "state",
      header: "Jurisdiction",
      cell: ({ row }) => <span className="font-medium">{row.original.state}</span>,
      size: 140,
      minSize: 100,
      meta: { grow: true },
    },
    {
      id: "gallons",
      accessorKey: "gallons",
      header: "Gallons",
      cell: ({ row }) => num(formatGallons(row.original.gallons)),
      size: 130,
      minSize: 100,
    },
    {
      id: "share",
      accessorFn: (row) => row.sharePct ?? -1,
      header: "Share",
      cell: ({ row }) => num(formatSharePct(row.original.sharePct)),
      size: 110,
      minSize: 100,
    },
    {
      id: "fuel_cost",
      accessorKey: "fuelCost",
      header: "Fuel cost",
      cell: ({ row }) => num(formatMoney(row.original.fuelCost)),
      size: 130,
      minSize: 100,
    },
    {
      id: "price_per_gallon",
      accessorFn: (row) => row.pricePerGallon ?? -1,
      header: "Avg price",
      cell: ({ row }) => num(formatPricePerGallon(row.original.pricePerGallon)),
      size: 140,
      minSize: 120,
    },
    {
      id: "purchases",
      accessorKey: "purchases",
      header: "Purchases",
      cell: ({ row }) => num(formatCount(row.original.purchases)),
      size: 130,
      minSize: 120,
    },
  ];
}

/** The per-company block shown when several companies are selected — one carrier per row. */
export function getIftaCompanyColumns(): ColumnDef<IftaCompanyTotals>[] {
  return [
    {
      // A carrier's row narrows nothing on click: the block reads like a filing summary.
      ...companyColumn<IftaCompanyTotals>((row) => row.company, { narrowOnClick: false }),
      meta: { grow: true },
    },
    {
      id: "gallons",
      accessorFn: (row) => Number(row.totalGallons ?? 0),
      header: "Gallons",
      cell: ({ row }) => num(formatGallons(row.original.totalGallons)),
      size: 130,
      minSize: 100,
    },
    {
      id: "miles",
      accessorFn: (row) => Number(row.totalMiles ?? 0),
      header: "Miles",
      cell: ({ row }) => num(formatMiles(row.original.totalMiles)),
      size: 120,
      minSize: 90,
    },
    {
      id: "fuel_cost",
      accessorKey: "fuelCost",
      header: "Fuel cost",
      cell: ({ row }) => num(formatMoney(row.original.fuelCost)),
      size: 130,
      minSize: 100,
    },
    {
      id: "purchases",
      accessorKey: "purchases",
      header: "Purchases",
      cell: ({ row }) => num(formatCount(row.original.purchases)),
      size: 130,
      minSize: 120,
    },
  ];
}
