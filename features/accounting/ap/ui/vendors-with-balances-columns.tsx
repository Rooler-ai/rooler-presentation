import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

import { formatApMoney } from "../lib/formatters";
import type { VendorWithBalancesRow } from "../model/driver-balance";
import { ColumnHeader } from "./column-header";

export interface VendorWithBalancesColumnActions {
  /** Drill into the balances of a single vendor — the name is the only trigger. */
  onOpenVendor: (vendorUuid: string) => void;
}

/** The vendor twin of `getDriversWithBalancesColumns`, field for field. */
export function getVendorsWithBalancesColumns({
  onOpenVendor,
}: VendorWithBalancesColumnActions): ColumnDef<VendorWithBalancesRow>[] {
  return [
    {
      id: "vendor",
      header: () => <ColumnHeader label="Vendor" />,
      accessorKey: "vendorName",
      // Deliberately not a vendor-detail link: this column drills into the
      // vendor's balances page, not the vendor's own detail page.
      cell: ({ row }) => (
        <Button
          variant="link"
          className="h-auto justify-start p-0 text-sm font-medium"
          onClick={() => onOpenVendor(row.original.vendorUuid)}
        >
          {row.original.vendorName || "Open"}
        </Button>
      ),
      size: 240,
      minSize: 160,
      enableHiding: false,
    },
    {
      id: "receivable",
      header: () => <ColumnHeader label="Receivable" />,
      accessorKey: "receivable",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatApMoney(row.original.receivable)}</span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "payable",
      header: () => <ColumnHeader label="Payable" />,
      accessorKey: "payable",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatApMoney(row.original.payable)}</span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "net_position",
      header: () => <ColumnHeader label="Net position" />,
      accessorKey: "netPosition",
      cell: ({ row }) => {
        const net = Number(row.original.netPosition);
        return (
          <span
            className={cn(
              "font-semibold tabular-nums",
              Number.isFinite(net) && net < 0 && "text-destructive",
            )}
          >
            {formatApMoney(row.original.netPosition)}
          </span>
        );
      },
      size: 150,
      minSize: 120,
    },
    {
      id: "balances_count",
      header: () => <ColumnHeader label="Balances" />,
      accessorKey: "balancesCount",
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">{row.original.balancesCount}</span>
      ),
      size: 110,
      minSize: 90,
      enableSorting: false,
    },
  ];
}
