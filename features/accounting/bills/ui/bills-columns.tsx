import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Button } from "@/shared/ui/components/button";
import { formatVendorType } from "@/entities/vendor";
import { StatusBadge } from "./status-badge";
import { BILL_STATUS_CONFIG } from "../model/status-config";
import { formatBillDate, formatBillMoney, formatBillType } from "../lib/formatters";
import type { BillRow } from "../model/bill";

export interface BillColumnActions {
  onOpenBill: (billUuid: string) => void;
}

/** Bills-in-batch columns (Figma 918:39006): plain labels, read-only status
 * pill — transitions live in the bill detail view. */
export function getBillColumns(actions: BillColumnActions): ColumnDef<BillRow>[] {
  return [
    {
      id: "reference_number",
      header: "Bill",
      accessorKey: "referenceNumber",
      cell: ({ row }) => (
        <Button
          variant="link"
          className="h-auto justify-start p-0 text-sm font-medium"
          onClick={() => actions.onOpenBill(row.original.uuid)}
        >
          {row.original.referenceNumber ?? "Draft bill"}
        </Button>
      ),
      size: 170,
      minSize: 130,
      enableHiding: false,
    },
    {
      id: "vendor",
      header: "Vendor",
      // A batch spans several vendors — this is what tells one bill in it
      // apart from the next, so it sits right after the bill's own reference.
      cell: ({ row }) =>
        row.original.vendorName ? (
          <span className="flex flex-col text-sm">
            <span className="font-medium">{row.original.vendorName}</span>
            <span className="text-xs text-muted-foreground">
              {formatVendorType(row.original.vendorType)}
            </span>
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
      size: 190,
      minSize: 150,
      enableSorting: false,
    },
    {
      id: "bill_type",
      header: "Type",
      accessorKey: "billType",
      cell: ({ row }) => <span className="text-sm">{formatBillType(row.original.billType)}</span>,
      size: 150,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => <StatusBadge config={BILL_STATUS_CONFIG[row.original.status]} />,
      size: 130,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "bill_date",
      header: "Bill date",
      accessorKey: "billDate",
      cell: ({ row }) => <span className="text-sm">{formatBillDate(row.original.billDate)}</span>,
      size: 130,
      minSize: 110,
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
      id: "total_net",
      header: "Net",
      accessorKey: "totalNet",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums text-sm">
          {formatBillMoney(row.original.totalNet)}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
  ];
}
