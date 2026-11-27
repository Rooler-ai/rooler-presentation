"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { AlertTriangle } from "lucide-react";

import { formatDate, formatMoney, titleCase } from "@/shared/lib/format";
import { EntityLink } from "@/shared/ui";

import type { AssetRow } from "../model/asset";

export interface AssetLedgerColumnOptions {
  truckPageHref: (truckUuid: string) => string;
  trailerPageHref: (trailerUuid: string) => string;
  /** Show the Kind column — only useful on the "All" tab. */
  showKind: boolean;
}

export function getAssetLedgerColumns({
  truckPageHref,
  trailerPageHref,
  showKind,
}: AssetLedgerColumnOptions): ColumnDef<AssetRow>[] {
  const columns: ColumnDef<AssetRow>[] = [
    {
      id: "unit",
      accessorKey: "unitNumber",
      header: "Unit",
      cell: ({ row }) => {
        const asset = row.original;
        const href =
          asset.kind === "truck" ? truckPageHref(asset.uuid) : trailerPageHref(asset.uuid);
        const detail = [asset.make, asset.model, asset.year ? String(asset.year) : null]
          .filter(Boolean)
          .join(" ");
        return (
          <div className="flex min-w-0 flex-col">
            <EntityLink href={href}>{asset.unitNumber}</EntityLink>
            {detail ? <span className="truncate text-xs text-label-tertiary">{detail}</span> : null}
          </div>
        );
      },
      size: 200,
      minSize: 160,
    },
  ];

  if (showKind) {
    columns.push({
      id: "kind",
      accessorKey: "kind",
      header: "Kind",
      cell: ({ row }) => <span className="text-sm text-label">{titleCase(row.original.kind)}</span>,
      size: 100,
      minSize: 90,
    });
  }

  columns.push(
    {
      id: "vin",
      accessorKey: "vin",
      header: "VIN",
      cell: ({ row }) => (
        <span className="font-mono text-xs text-label-secondary">{row.original.vin ?? "—"}</span>
      ),
      size: 180,
      minSize: 140,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <span className="text-sm text-label">
          {row.original.status ? titleCase(row.original.status) : "—"}
        </span>
      ),
      size: 120,
      minSize: 100,
    },
    {
      id: "ownership",
      accessorKey: "ownerName",
      header: "Ownership",
      cell: ({ row }) => {
        const { ownerName, ownershipType } = row.original;
        if (!ownerName && !ownershipType) return <span className="text-label-tertiary">—</span>;
        return (
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm text-label">{ownerName ?? "—"}</span>
            {ownershipType ? (
              <span className="truncate text-xs text-label-tertiary">
                {titleCase(ownershipType)}
              </span>
            ) : null}
          </div>
        );
      },
      size: 170,
      minSize: 140,
    },
    {
      id: "finance",
      accessorKey: "lenderName",
      header: "Finance",
      cell: ({ row }) => {
        const { financeType, lenderName, monthlyPayment, nextDueDate, isOverdue } = row.original;
        if (!financeType) return <span className="text-label-tertiary">No active financing</span>;
        return (
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium text-label">
              {lenderName ?? titleCase(financeType)}
              {monthlyPayment ? ` · ${formatMoney(monthlyPayment)}/mo` : ""}
            </span>
            {nextDueDate ? (
              <span
                className={
                  isOverdue
                    ? "flex items-center gap-1 truncate text-xs font-medium text-red-600"
                    : "truncate text-xs text-label-tertiary"
                }
              >
                {isOverdue ? <AlertTriangle className="size-3 shrink-0" aria-hidden /> : null}
                Due {formatDate(nextDueDate)}
              </span>
            ) : null}
          </div>
        );
      },
      size: 220,
      minSize: 180,
    },
    {
      id: "direct_cost",
      accessorKey: "directCostTotal",
      header: "Direct cost",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums text-label">
          {formatMoney(row.original.directCostTotal)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
  );

  return columns;
}
