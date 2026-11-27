"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { TableStatusDot, companyColumn } from "@/shared/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import type { ContractStatus, DriverContractRead } from "@/shared/api/generated/models";

import { CONTRACT_TYPE_LABELS } from "../lib/driver-contract-form.schema";
import { formatDate, formatRateType, formatRateValue } from "../lib/formatters";
import { DriverContractStatusSelect } from "./driver-contract-status-select";
import { DRIVER_CONTRACT_STATUS_CONFIG } from "../model/status-config";

const dash = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === "" ? "—" : value;

export interface DriverContractColumnActions {
  driverNameByUuid: Map<string, string>;
  isMutating: boolean;
  /** `driver_contracts:update` — status select and Edit go read-only without it. */
  canUpdate: boolean;
  onEdit: (row: DriverContractRead) => void;
  onStatusChange: (row: DriverContractRead, target: ContractStatus) => void;
  onDelete: (row: DriverContractRead) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export function getDriverContractColumns({
  driverNameByUuid,
  isMutating,
  canUpdate,
  onEdit,
  onStatusChange,
  onDelete,
  showCompany,
}: DriverContractColumnActions): ColumnDef<DriverContractRead>[] {
  return [
    {
      id: "driver",
      accessorKey: "driver_uuid",
      header: "Driver",
      cell: ({ row }) => {
        const label =
          driverNameByUuid.get(row.original.driver_uuid) ??
          `Driver ${row.original.driver_uuid.slice(0, 8)}`;
        return <span className="text-sm font-medium">{label}</span>;
      },
      size: 200,
      minSize: 160,
    },
    ...(showCompany ? [companyColumn<DriverContractRead>((row) => row.company)] : []),
    {
      id: "contract_number",
      accessorKey: "contract_number",
      header: "Contract Number",
      cell: ({ row }) => dash(row.original.contract_number),
      size: 150,
      minSize: 120,
    },
    {
      id: "contract_type",
      accessorKey: "contract_type",
      header: "Contract Type",
      cell: ({ row }) => CONTRACT_TYPE_LABELS[row.original.contract_type],
      size: 160,
      minSize: 130,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        if (!canUpdate) {
          const config = DRIVER_CONTRACT_STATUS_CONFIG[row.original.status];
          return (
            <div className="flex min-w-0 items-center gap-2">
              <TableStatusDot color={config.dotColor} className="shrink-0" />
              <span className="truncate text-sm font-medium">{config.label}</span>
            </div>
          );
        }
        return (
          <DriverContractStatusSelect
            status={row.original.status}
            disabled={isMutating}
            onChange={(target) => onStatusChange(row.original, target)}
          />
        );
      },
      size: 150,
      minSize: 130,
    },
    {
      id: "rate_type",
      accessorKey: "rate_type",
      header: "Rate Type",
      cell: ({ row }) => formatRateType(row.original.rate_type),
      size: 120,
      minSize: 100,
    },
    {
      id: "rate_value",
      header: "Rate Value",
      cell: ({ row }) => <span className="tabular-nums">{formatRateValue(row.original)}</span>,
      size: 150,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "hold_weeks",
      accessorKey: "hold_weeks",
      header: "Hold Weeks",
      cell: ({ row }) => <span className="tabular-nums">{dash(row.original.hold_weeks)}</span>,
      size: 110,
      minSize: 90,
    },
    {
      id: "contract_start_date",
      accessorKey: "contract_start_date",
      header: "Start Date",
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {formatDate(row.original.contract_start_date)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "contract_end_date",
      accessorKey: "contract_end_date",
      header: "End Date",
      cell: ({ row }) => (
        <span className="text-muted-foreground">{formatDate(row.original.contract_end_date)}</span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "days_remaining",
      accessorKey: "days_remaining",
      header: "Days Remaining",
      cell: ({ row }) => {
        const { days_remaining, is_expired, is_expiring_soon } = row.original;
        if (is_expired) return <span className="font-medium text-red-600">Expired</span>;
        if (days_remaining == null) return <span className="text-muted-foreground">—</span>;
        return (
          <span className={`tabular-nums ${is_expiring_soon ? "font-medium text-amber-600" : ""}`}>
            {days_remaining}
          </span>
        );
      },
      size: 130,
      minSize: 110,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: "Created At",
      cell: ({ row }) => (
        <span className="text-muted-foreground">{formatDate(row.original.created_at)}</span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                disabled={isMutating}
                aria-label="Row actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <Can permission={PERMISSIONS.DRIVER_CONTRACTS_UPDATE}>
                <DropdownMenuItem onSelect={() => onEdit(row.original)}>
                  <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                </DropdownMenuItem>
              </Can>
              <Can permission={PERMISSIONS.DRIVER_CONTRACTS_DELETE}>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => onDelete(row.original)}
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                </DropdownMenuItem>
              </Can>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
