import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { NameCell } from "./name-cell";
import { StatusCell } from "./status-cell";
import type { BrokerRow } from "@/entities/broker";
import type { BrokerColumnActions } from "./types";
import { cn } from "@shared/lib";

export function getBrokerColumns(actions: BrokerColumnActions): ColumnDef<BrokerRow>[] {
  return [
    {
      id: "name",
      header: "Name",
      accessorKey: "name",
      cell: ({ row }) => <NameCell row={row} actions={actions} />,
      size: 250,
      minSize: 200,
      enableHiding: false,
    },
    {
      id: "email",
      header: "Email",
      accessorKey: "email",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm truncate">{row.getValue("email")}</span>
      ),
      size: 220,
      minSize: 180,
      enableSorting: false,
    },
    {
      id: "phone",
      header: "Phone",
      accessorKey: "phone",
      cell: ({ row }) => <span className="text-sm">{row.getValue("phone")}</span>,
      size: 140,
      minSize: 120,
    },
    {
      id: "websiteUrl",
      header: "Website",
      accessorKey: "websiteUrl",
      cell: ({ row }) => {
        const url = row.getValue<string>("websiteUrl");
        return url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-primary hover:underline truncate block"
          >
            {url}
          </a>
        ) : (
          <span className="text-muted-foreground text-sm">—</span>
        );
      },
      size: 200,
      minSize: 160,
    },
    {
      id: "address",
      header: "Address",
      accessorKey: "address",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm truncate">{row.getValue("address")}</span>
      ),
      size: 240,
      minSize: 200,
    },
    {
      id: "mcNumber",
      header: "MC Number",
      accessorKey: "mcNumber",
      cell: ({ row }) => <span className="text-sm font-mono">{row.getValue("mcNumber")}</span>,
      size: 140,
      minSize: 120,
    },
    {
      id: "creditScore",
      header: "Credit Score",
      accessorKey: "creditScore",
      cell: ({ row }) => {
        const score = row.getValue<number>("creditScore");
        const colorClass =
          score >= 750 ? "text-green-600" : score >= 650 ? "text-yellow-600" : "text-red-600";
        return <span className={cn("text-sm font-medium", colorClass)}>{score}</span>;
      },
      size: 120,
      minSize: 100,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => (
        <StatusCell brokerUuid={row.original.id} status={row.getValue("status")} />
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "warnings",
      header: "Warnings",
      accessorKey: "warnings",
      cell: ({ row }) => {
        const warnings = row.getValue<number>("warnings");
        return warnings > 0 ? (
          <span className="inline-flex items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-xs font-medium px-2 py-0.5">
            {warnings}
          </span>
        ) : (
          <span className="text-muted-foreground text-sm">None</span>
        );
      },
      size: 100,
      minSize: 80,
    },
  ];
}

export type { BrokerColumnActions };
