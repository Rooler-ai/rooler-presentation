import { companyColumn } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { IconEdit02 } from "@/shared/ui/icons";
import { formatPrice, formatUpdatedAt, chainLabel } from "../../lib/formatters";
import type { FuelStopRow } from "../../model/fuel";
import type { FuelColumnActions } from "./types";

export function getFuelColumns(actions?: FuelColumnActions): ColumnDef<FuelStopRow>[] {
  const onEditStop = actions?.onEditStop;
  return [
    {
      id: "stationName",
      header: "Station name",
      accessorKey: "stationName",
      cell: ({ row }) => <div className="font-medium truncate">{row.getValue("stationName")}</div>,
      size: 240,
      minSize: 180,
      enableHiding: false,
    },
    // Stops are per company: under several selected companies the row names its own.
    ...(actions?.showCompany ? [companyColumn<FuelStopRow>((row) => row.company)] : []),
    {
      id: "chain",
      header: "Chain",
      accessorKey: "chain",
      cell: ({ row }) => {
        const chain = row.getValue("chain") as string;
        return <span className="text-sm text-muted-foreground">{chainLabel(chain)}</span>;
      },
      size: 120,
      minSize: 100,
    },
    {
      id: "streetAddress",
      header: "Address",
      accessorKey: "streetAddress",
      cell: ({ row }) => (
        <span className="text-sm truncate">{row.getValue("streetAddress") || "—"}</span>
      ),
      size: 200,
      minSize: 140,
    },
    {
      id: "city",
      header: "City",
      accessorKey: "city",
      cell: ({ row }) => <span className="text-sm">{row.getValue("city") || "—"}</span>,
      size: 140,
      minSize: 100,
    },
    {
      id: "state",
      header: "State",
      accessorKey: "state",
      cell: ({ row }) => (
        <span className="text-sm font-medium">{row.getValue("state") || "—"}</span>
      ),
      size: 80,
      minSize: 60,
    },
    {
      id: "zip",
      header: "ZIP",
      accessorKey: "zip",
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.getValue("zip") || "—"}</span>
      ),
      size: 90,
      minSize: 70,
    },
    {
      id: "currentPrice",
      header: "Price (CPG)",
      accessorKey: "currentPrice",
      cell: ({ row }) => {
        const price = row.getValue("currentPrice") as number | null;
        if (price == null) {
          return <span className="text-sm text-muted-foreground">—</span>;
        }
        return <span className="text-sm font-semibold tabular-nums">{formatPrice(price)}</span>;
      },
      size: 120,
      minSize: 100,
    },
    {
      id: "priceUpdatedAt",
      header: "Price Updated",
      accessorKey: "priceUpdatedAt",
      cell: ({ row }) => {
        const updatedAt = row.getValue("priceUpdatedAt") as string;
        return <span className="text-sm text-muted-foreground">{formatUpdatedAt(updatedAt)}</span>;
      },
      size: 130,
      minSize: 100,
    },
    ...(onEditStop
      ? ([
          {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => (
              <div className="flex w-full justify-end">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditStop(row.original);
                  }}
                  title="Edit station"
                  aria-label="Edit station"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-label-tertiary hover:bg-surface-secondary hover:text-label"
                >
                  <IconEdit02 className="h-4 w-4" />
                </button>
              </div>
            ),
            size: 100,
            minSize: 80,
            enableSorting: false,
            enableHiding: false,
          },
        ] satisfies ColumnDef<FuelStopRow>[])
      : []),
  ];
}
