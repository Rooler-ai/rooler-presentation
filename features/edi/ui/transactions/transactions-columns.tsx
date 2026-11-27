"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { companyColumn } from "@/shared/ui";
import { CellActions } from "@/shared/ui/cell-actions";
import { Badge } from "@/shared/ui/components/badge";
import type { EdiTransactionRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";

import { TRANSACTION_TYPE_LABELS } from "../../model/status-labels";
import { StatusTrackBadges } from "./status-track-badges";

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

export interface TransactionColumnActions {
  onOpen: (transactionUuid: string) => void;
  /** `useShowCompanyColumn()` — the Company column, only under several companies. */
  showCompany?: boolean;
}

export function getTransactionsColumns({
  onOpen,
  showCompany = false,
}: TransactionColumnActions): ColumnDef<EdiTransactionRead>[] {
  return [
    {
      id: "transaction_type",
      accessorKey: "transaction_type",
      header: "Document",
      cell: ({ row }) => (
        <div className="group/cell relative flex w-full items-center pr-2">
          <span className="truncate font-medium">
            {TRANSACTION_TYPE_LABELS[row.original.transaction_type]}
          </span>
          <CellActions onOpen={() => onOpen(row.original.uuid)} openAriaLabel="Open transaction" />
        </div>
      ),
      size: 160,
      minSize: 140,
    },
    {
      id: "direction",
      accessorKey: "direction",
      header: "Direction",
      cell: ({ row }) => (
        <Badge variant="outline" className="capitalize">
          {row.original.direction}
        </Badge>
      ),
      size: 100,
      minSize: 90,
    },
    {
      id: "business_number",
      accessorKey: "business_number",
      header: "Shipment",
      cell: ({ row }) => (
        <span className="truncate font-mono text-sm">{dash(row.original.business_number)}</span>
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "partner",
      header: "Partner",
      cell: ({ row }) => (
        <span className="truncate">{row.original.partner?.partner_organization_name ?? "—"}</span>
      ),
      size: 180,
      minSize: 130,
      enableSorting: false,
    },
    ...(showCompany ? [companyColumn<EdiTransactionRead>((row) => row.company)] : []),
    {
      id: "status_tracks",
      header: "Status",
      cell: ({ row }) => (
        <StatusTrackBadges
          validationStatus={row.original.validation_status}
          deliveryStatus={row.original.delivery_status}
          acknowledgmentStatus={row.original.acknowledgment_status}
          processingStatus={row.original.processing_status}
          size="sm"
        />
      ),
      size: 320,
      minSize: 260,
      enableSorting: false,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "Occurred",
      cell: ({ row }) => formatDateTime(row.original.created_at),
      size: 160,
      minSize: 140,
      meta: { grow: true },
    },
  ];
}
