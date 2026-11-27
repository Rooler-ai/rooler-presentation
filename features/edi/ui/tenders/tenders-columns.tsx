"use client";

import { companyColumn, HoverPrefetchLink } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { CellActions } from "@/shared/ui/cell-actions";
import type { EdiTenderRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

import { formatRespondBy } from "../../model/formatters";
import { TENDER_PURPOSE_LABELS } from "../../model/status-labels";
import { TenderActions } from "./tender-actions";
import { TenderStatusBadge } from "./tender-status-badge";

/** Load link cell — routes into the per-load EDI page, not the load detail page. */
function TenderLoadCell({ load }: { load: EdiTenderRead["load"] }) {
  if (!load) return <span className="text-label-tertiary">—</span>;
  return (
    <HoverPrefetchLink
      href={`/edi/loads/${load.uuid}`}
      className="truncate font-medium text-primary hover:underline"
    >
      {load.load_number ?? load.internal_id ?? load.uuid}
    </HoverPrefetchLink>
  );
}

export interface TenderColumnActions {
  onOpen: (tenderUuid: string) => void;
  /** `useShowCompanyColumn()` — the Company column, only under several companies. */
  showCompany?: boolean;
}

export function getTendersColumns({
  onOpen,
  showCompany = false,
}: TenderColumnActions): ColumnDef<EdiTenderRead>[] {
  return [
    {
      id: "shipment_id",
      accessorKey: "shipment_id",
      header: "Shipment",
      cell: ({ row }) => (
        <div className="group/cell relative flex w-full items-center pr-2">
          <span className="truncate font-mono text-sm font-medium">{row.original.shipment_id}</span>
          <CellActions onOpen={() => onOpen(row.original.uuid)} openAriaLabel="Open tender" />
        </div>
      ),
      size: 160,
      minSize: 130,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <TenderStatusBadge status={row.original.status} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "purpose",
      accessorKey: "purpose",
      header: "Purpose",
      cell: ({ row }) => TENDER_PURPOSE_LABELS[row.original.purpose],
      size: 110,
      minSize: 90,
    },
    {
      id: "partner",
      header: "Partner",
      cell: ({ row }) => (
        <span className="truncate">{row.original.partner?.partner_organization_name ?? "—"}</span>
      ),
      size: 200,
      minSize: 140,
      enableSorting: false,
    },
    // The inbox spans the selection; which company a tender was sent to
    // matters only when there is more than one on screen.
    ...(showCompany ? [companyColumn<EdiTenderRead>((row) => row.company)] : []),
    {
      id: "load",
      header: "Load",
      cell: ({ row }) => <TenderLoadCell load={row.original.load} />,
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "revision",
      accessorKey: "revision",
      header: "Rev",
      cell: ({ row }) => row.original.revision,
      size: 70,
      minSize: 60,
    },
    {
      id: "respond_by",
      accessorKey: "respond_by",
      header: "Respond by",
      cell: ({ row }) => (
        <span className={row.original.respond_by ? undefined : "text-label-tertiary"}>
          {formatRespondBy(row.original.respond_by)}
        </span>
      ),
      size: 170,
      minSize: 140,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "Received",
      cell: ({ row }) => formatDate(row.original.created_at),
      size: 120,
      minSize: 100,
      meta: { grow: true },
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <TenderActions
          tenderUuid={row.original.uuid}
          status={row.original.status}
          offeredRate={row.original.rate}
          variant="row"
        />
      ),
      size: 120,
      minSize: 110,
    },
  ];
}
