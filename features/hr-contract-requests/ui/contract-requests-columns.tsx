"use client";

import type { ContractRequestRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import {
  DriverPageLink,
  EntityLink,
  OutlineStatusBadge,
  TruncatedText,
  companyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import type { ContractRequestActionGate } from "../lib/permissions";
import { summarizeAsked } from "../lib/proposed-terms";
import {
  CONTRACT_KIND_LABELS,
  CONTRACT_REQUEST_KIND_LABELS,
  CONTRACT_REQUEST_STATUS_CONFIG,
} from "../model/labels";

export interface ContractRequestColumnsOptions {
  /** The selection spans several companies (`useShowCompanyColumn()`). */
  showCompany: boolean;
  /** `useEntityDetailUrlOpeners().vendorPageHref`, read once by the table. */
  vendorPageHref: (vendorUuid: string) => string;
  gateFor: (request: ContractRequestRead) => ContractRequestActionGate;
  onApprove: (request: ContractRequestRead) => void;
  onDecline: (request: ContractRequestRead) => void;
}

function WhoCell({
  request,
  vendorPageHref,
}: {
  request: ContractRequestRead;
  vendorPageHref: (vendorUuid: string) => string;
}) {
  const person = request.contract_kind === "owner" ? request.vendor : request.driver;
  const name = person?.name?.trim() || "—";
  return (
    <div className="flex min-w-0 flex-col">
      {request.contract_kind === "driver" ? (
        <DriverPageLink driverUuid={person?.uuid} name={name} />
      ) : person?.uuid ? (
        <EntityLink href={vendorPageHref(person.uuid)}>{name}</EntityLink>
      ) : (
        <span className="truncate text-sm font-medium">{name}</span>
      )}
      <span className="text-xs text-label-tertiary">
        {CONTRACT_KIND_LABELS[request.contract_kind]}
      </span>
    </div>
  );
}

function ActionsCell({
  request,
  gate,
  onApprove,
  onDecline,
}: {
  request: ContractRequestRead;
  gate: ContractRequestActionGate;
  onApprove: (request: ContractRequestRead) => void;
  onDecline: (request: ContractRequestRead) => void;
}) {
  if (!gate.showApprove && !gate.canDecline) return null;
  const approve = (
    <Button
      size="sm"
      className="h-8 rounded-lg px-3 shadow-none"
      disabled={!gate.canApprove}
      onClick={() => onApprove(request)}
    >
      Approve
    </Button>
  );
  return (
    <div className="flex items-center justify-end gap-2">
      {gate.canDecline ? (
        <Button
          size="sm"
          variant="outline"
          className="h-8 rounded-lg border-line px-3 shadow-none"
          onClick={() => onDecline(request)}
        >
          Decline
        </Button>
      ) : null}
      {gate.showApprove ? (
        gate.approveBlockedReason ? (
          <Tooltip>
            {/* A disabled button fires no pointer events — the span carries the tooltip. */}
            <TooltipTrigger asChild>
              <span tabIndex={0}>{approve}</span>
            </TooltipTrigger>
            <TooltipContent className="max-w-64">{gate.approveBlockedReason}</TooltipContent>
          </Tooltip>
        ) : (
          approve
        )
      ) : null}
    </div>
  );
}

export const getContractRequestColumns = ({
  showCompany,
  vendorPageHref,
  gateFor,
  onApprove,
  onDecline,
}: ContractRequestColumnsOptions): ColumnDef<ContractRequestRead>[] => [
  {
    id: "who",
    header: "Who",
    cell: ({ row }) => <WhoCell request={row.original} vendorPageHref={vendorPageHref} />,
    size: 200,
    minSize: 160,
  },
  ...(showCompany ? [companyColumn<ContractRequestRead>((row) => row.company)] : []),
  {
    id: "kind",
    accessorKey: "kind",
    header: "Request",
    cell: ({ row }) => (
      <span className="text-sm">{CONTRACT_REQUEST_KIND_LABELS[row.original.kind]}</span>
    ),
    size: 120,
    minSize: 100,
  },
  {
    id: "contract",
    header: "Contract",
    cell: ({ row }) => (
      <span className="text-sm tabular-nums">{row.original.contract.contract_number || "—"}</span>
    ),
    size: 120,
    minSize: 100,
  },
  {
    id: "asked",
    header: "Asked",
    cell: ({ row }) => (
      <TruncatedText className="text-sm">{summarizeAsked(row.original)}</TruncatedText>
    ),
    size: 260,
    minSize: 180,
  },
  {
    id: "reason",
    accessorKey: "reason",
    header: "Reason",
    cell: ({ row }) =>
      row.original.reason?.trim() ? (
        <TruncatedText className="text-sm text-label-secondary">
          {row.original.reason}
        </TruncatedText>
      ) : (
        <span className="text-sm text-label-tertiary">—</span>
      ),
    size: 240,
    minSize: 160,
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const config = CONTRACT_REQUEST_STATUS_CONFIG[row.original.status];
      return (
        <OutlineStatusBadge
          label={config?.label ?? row.original.status}
          className={config?.textClassName}
        />
      );
    },
    size: 110,
    minSize: 100,
  },
  {
    id: "created_at",
    accessorKey: "created_at",
    header: "Sent",
    cell: ({ row }) => <span className="text-sm">{formatDate(row.original.created_at)}</span>,
    size: 130,
    minSize: 110,
  },
  {
    id: "actions",
    header: "",
    enableHiding: false,
    enableSorting: false,
    cell: ({ row }) => (
      <ActionsCell
        request={row.original}
        gate={gateFor(row.original)}
        onApprove={onApprove}
        onDecline={onDecline}
      />
    ),
    size: 190,
    minSize: 170,
  },
];
