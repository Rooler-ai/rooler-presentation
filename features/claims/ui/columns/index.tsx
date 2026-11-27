"use client";

import React from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { companyColumn, TableStatusDot } from "@/shared/ui";

import { claimTypeLabel } from "../../lib/claims-board";
import { formatClaimDate } from "../../lib/format-claim-date";
import {
  getClaimStageColor,
  getClaimStageLabel,
  getClaimStatusColor,
  getClaimStatusLabel,
  type ClaimRow,
} from "../../model";
import { ClaimIdCell } from "./claim-id-cell";
import { ClaimEntityCell } from "./claim-entity-cell";

/** Plain text cell with the app-wide "—" empty fallback (as in Inspections). */
const textCell = (value: string | null | undefined) => (
  <span className="truncate text-sm">{value?.trim() ? value : "—"}</span>
);

export interface ClaimsColumnActions {
  onOpenClaim: (claimUuid: string) => void;
  onOpenDriver: (driverId: string) => void;
  onOpenTruck: (truckId: string) => void;
  onOpenTrailer: (trailerId: string) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export const getClaimsColumns = ({
  onOpenClaim,
  onOpenDriver,
  onOpenTruck,
  onOpenTrailer,
  showCompany = false,
}: ClaimsColumnActions): ColumnDef<ClaimRow>[] => [
  {
    id: "claimId",
    accessorKey: "claimId",
    enableHiding: false,
    header: "Claim ID",
    cell: ({ row }) => (
      <ClaimIdCell
        claimId={row.getValue("claimId") as string}
        uuid={row.original.uuid}
        onOpen={onOpenClaim}
      />
    ),
    size: 180,
    minSize: 150,
  },
  ...(showCompany ? [companyColumn<ClaimRow>((row) => row.company)] : []),
  {
    id: "claimType",
    accessorKey: "claimType",
    header: "Claim type",
    cell: ({ row }) => textCell(claimTypeLabel(row.original.claimType)),
    size: 160,
    minSize: 130,
  },
  {
    id: "firstDriver",
    accessorKey: "firstDriver",
    header: "Driver 1",
    cell: ({ row }) => (
      <ClaimEntityCell
        label={row.original.firstDriver || ""}
        uuid={row.original.firstDriverUuid}
        onOpen={onOpenDriver}
        openAriaLabel="Open driver details"
      />
    ),
    size: 200,
    minSize: 160,
  },
  {
    id: "secondDriver",
    accessorKey: "secondDriver",
    header: "Driver 2",
    cell: ({ row }) => (
      <ClaimEntityCell
        label={row.original.secondDriver || ""}
        uuid={row.original.secondDriverUuid}
        onOpen={onOpenDriver}
        openAriaLabel="Open driver details"
      />
    ),
    size: 200,
    minSize: 160,
  },
  {
    id: "trailer",
    accessorKey: "trailer",
    header: "Trailer",
    cell: ({ row }) => (
      <ClaimEntityCell
        label={row.original.trailer || ""}
        uuid={row.original.trailerUuid}
        onOpen={onOpenTrailer}
        openAriaLabel="Open trailer details"
      />
    ),
    size: 160,
    minSize: 130,
  },
  {
    id: "truck",
    accessorKey: "truck",
    header: "Truck",
    cell: ({ row }) => (
      <ClaimEntityCell
        label={row.original.truck || ""}
        uuid={row.original.truckUuid}
        onOpen={onOpenTruck}
        openAriaLabel="Open truck details"
      />
    ),
    size: 160,
    minSize: 130,
  },
  {
    id: "incidentDate",
    accessorKey: "incidentDate",
    header: "Incident date",
    cell: ({ row }) => {
      const val = row.getValue("incidentDate") as string | null;
      return <span className="text-sm">{val ? formatClaimDate(val) : "—"}</span>;
    },
    size: 170,
    minSize: 140,
  },
  {
    id: "amount",
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => {
      const { amount, amountLabel } = row.original;
      return (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">
            {amount != null ? `$${amount.toLocaleString()}` : "—"}
          </span>
          {amountLabel ? (
            <span className="truncate text-xs text-label-secondary">{amountLabel}</span>
          ) : null}
        </span>
      );
    },
    size: 170,
    minSize: 140,
  },
  {
    id: "stage",
    accessorKey: "stage",
    header: "Stage",
    // Read-only: a stage moves on the claim page (`POST …/stage`), never by PATCH.
    cell: ({ row }) => {
      const stage = row.getValue("stage") as string;
      return (
        <div className="flex items-center gap-2 px-3">
          <TableStatusDot className="shrink-0" color={getClaimStageColor(stage)} />
          <span className="text-sm font-medium">
            {row.original.stageLabel?.trim() || getClaimStageLabel(stage)}
          </span>
        </div>
      );
    },
    size: 190,
    minSize: 160,
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    // Read-only: only Close / Reopen on the claim page change a status.
    cell: ({ row }) => {
      const status = row.getValue("status") as string;
      return (
        <div className="flex items-center gap-2 px-3">
          <TableStatusDot className="shrink-0" color={getClaimStatusColor(status)} />
          <span className="text-sm font-medium">{getClaimStatusLabel(status)}</span>
        </div>
      );
    },
    size: 190,
    minSize: 160,
  },
  {
    id: "nextActionDate",
    accessorKey: "nextActionDate",
    header: "Next action",
    cell: ({ row }) => {
      const val = row.getValue("nextActionDate") as string | null;
      return <span className="text-sm">{val ? formatClaimDate(val) : "—"}</span>;
    },
    size: 170,
    minSize: 140,
  },
  {
    id: "location",
    accessorKey: "locationLabel",
    header: "Location",
    cell: ({ row }) => textCell(row.original.locationLabel),
    size: 240,
    minSize: 180,
  },
];
