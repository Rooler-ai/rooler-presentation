import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Button } from "@/shared/ui/components/button";
import { companyColumn } from "@/shared/ui";
import { StatusBadge } from "./status-badge";
import { BILLS_BATCH_STATUS_CONFIG } from "../model/status-config";
import { formatBillMoney, formatBillPeriod } from "../lib/formatters";
import type { BillsBatchRow } from "../model/bills-batch";

export interface BillsBatchColumnActions {
  onOpenBatch: (batchUuid: string) => void;
  /** Add the batch's Company column — only while the page spans several companies. */
  showCompany?: boolean;
}

/** Landing columns per Figma 918:35820: Batch | Pay period | Status | Bills |
 * Gross | Deduct | Net. Vendor / bill-date stay reachable via the filter panel
 * and the batch detail. */
export function getBillsBatchColumns(actions: BillsBatchColumnActions): ColumnDef<BillsBatchRow>[] {
  return [
    {
      id: "reference_number",
      header: "Batch",
      accessorKey: "referenceNumber",
      cell: ({ row }) => (
        <Button
          variant="link"
          className="h-auto justify-start p-0 text-sm font-medium"
          onClick={() => actions.onOpenBatch(row.original.uuid)}
        >
          {row.original.referenceNumber ?? "Draft batch"}
        </Button>
      ),
      size: 160,
      minSize: 120,
      enableHiding: false,
    },
    ...(actions.showCompany
      ? [
          companyColumn<BillsBatchRow>((batch) => batch.company, {
            enableSorting: false,
          }),
        ]
      : []),
    {
      id: "period",
      header: "Pay period",
      cell: ({ row }) => (
        <span className="text-sm">
          {formatBillPeriod(row.original.periodStart, row.original.periodEnd)}
        </span>
      ),
      size: 210,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      // Read-only in the list — status changes live in the batch detail view.
      cell: ({ row }) => <StatusBadge config={BILLS_BATCH_STATUS_CONFIG[row.original.status]} />,
      size: 130,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "bills_count",
      header: "Bills",
      accessorKey: "billsCount",
      cell: ({ row }) => <span className="tabular-nums text-sm">{row.original.billsCount}</span>,
      size: 90,
      minSize: 70,
    },
    {
      id: "total_gross",
      header: "Gross",
      accessorKey: "totalGross",
      cell: ({ row }) => (
        <span className="tabular-nums text-sm">{formatBillMoney(row.original.totalGross)}</span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "total_deductions",
      header: "Deduct",
      accessorKey: "totalDeductions",
      cell: ({ row }) => (
        <span className="tabular-nums text-sm">
          {formatBillMoney(row.original.totalDeductions)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "total_due",
      header: "Net",
      accessorKey: "totalDue",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums text-sm">
          {formatBillMoney(row.original.totalDue)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
  ];
}
