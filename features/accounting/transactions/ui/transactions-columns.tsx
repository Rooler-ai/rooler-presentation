"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { AppAccountingLedgerResponsesLedgerTransactionSummary as TransactionSummary } from "@/shared/api/generated/models";
import { companyColumn } from "@/shared/ui";

import { formatAmount, formatDate } from "../lib/formatters";
import { DirectionBadge } from "./direction-badge";

const dash = (value: string | null | undefined) => (value && value.trim() !== "" ? value : "—");

export interface TransactionColumnOptions {
  /** Add the transaction's Company column — only while the page spans several companies. */
  showCompany?: boolean;
}

/** Row click opens the detail modal — no per-row open button. */
export function getTransactionColumns({
  showCompany = false,
}: TransactionColumnOptions = {}): ColumnDef<TransactionSummary>[] {
  return [
    {
      id: "transaction_date",
      accessorKey: "transaction_date",
      header: "Date",
      cell: ({ row }) => (
        <span className="font-medium">{formatDate(row.original.transaction_date)}</span>
      ),
      size: 150,
      minSize: 110,
    },
    {
      id: "reference_number",
      accessorKey: "reference_number",
      header: "Reference",
      cell: ({ row }) => (
        <span className="truncate text-sm font-medium">{dash(row.original.reference_number)}</span>
      ),
      size: 180,
      minSize: 110,
    },
    ...(showCompany
      ? [
          companyColumn<TransactionSummary>((transaction) => transaction.company, {
            enableSorting: false,
          }),
        ]
      : []),
    {
      id: "direction",
      accessorKey: "direction",
      header: "Direction",
      cell: ({ row }) => <DirectionBadge direction={row.original.direction} />,
      size: 130,
      minSize: 90,
    },
    {
      id: "amount",
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => formatAmount(row.original.amount),
      size: 160,
      minSize: 110,
    },
    {
      id: "category_name",
      accessorKey: "category_name",
      header: "Category",
      cell: ({ row }) => dash(row.original.category_name),
      size: 240,
      minSize: 140,
    },
    {
      id: "description",
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => (
        <span className="text-muted-foreground line-clamp-1">{dash(row.original.description)}</span>
      ),
      size: 360,
      minSize: 180,
      enableSorting: false,
    },
  ];
}
