"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Button } from "@/shared/ui/components/button";
import { IconEdit02, IconTrash01 } from "@/shared/ui/icons";
import type { TollDeviceRead } from "@/shared/api/generated/models";

import { TOLL_DEVICE_PROVIDER_LABELS } from "../model/labels";
import { TollDeviceStatusBadge } from "./toll-device-status-badge";

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

/** Circular pill buttons (matches the fuel cards grid's action rail). */
const pillClass =
  "size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary text-label-secondary hover:bg-surface-tertiary hover:text-label";

const ActionsCell = ({
  device,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: {
  device: TollDeviceRead;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (device: TollDeviceRead) => void;
  onDelete: (device: TollDeviceRead) => void;
}) => {
  const deviceLabel = device.nickname?.trim() || `transponder ${device.device_number}`;
  return (
    <div className="flex w-full items-center justify-end gap-2">
      {canUpdate ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={pillClass}
          onClick={(event) => {
            event.stopPropagation();
            onEdit(device);
          }}
          aria-label={`Edit ${deviceLabel}`}
          title="Edit"
        >
          <IconEdit02 className="size-4" aria-hidden />
        </Button>
      ) : null}
      {canDelete ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={pillClass}
          onClick={(event) => {
            event.stopPropagation();
            onDelete(device);
          }}
          aria-label={`Delete ${deviceLabel}`}
          title="Delete"
        >
          <IconTrash01 className="size-4" aria-hidden />
        </Button>
      ) : null}
    </div>
  );
};

export interface TollDeviceColumnActions {
  /** RBAC `toll_device:update` / `:delete` — computed by the table. */
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (device: TollDeviceRead) => void;
  onDelete: (device: TollDeviceRead) => void;
}

export function getTollDeviceColumns({
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: TollDeviceColumnActions): ColumnDef<TollDeviceRead>[] {
  return [
    {
      id: "device_number",
      accessorKey: "device_number",
      header: "Transponder",
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate font-mono text-sm font-medium">
            {row.original.device_number}
          </span>
          {row.original.nickname ? (
            <span className="truncate text-xs text-label-tertiary">{row.original.nickname}</span>
          ) : null}
        </div>
      ),
      size: 190,
      minSize: 140,
      enableHiding: false,
    },
    {
      id: "provider",
      accessorKey: "provider",
      header: "Provider",
      cell: ({ row }) =>
        TOLL_DEVICE_PROVIDER_LABELS[row.original.provider] ?? row.original.provider,
      size: 130,
      minSize: 100,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <TollDeviceStatusBadge status={row.original.status} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "current_truck",
      header: "Truck",
      cell: ({ row }) => (
        <span className="truncate">{dash(row.original.current_truck?.truck_number)}</span>
      ),
      size: 120,
      minSize: 90,
      enableSorting: false,
    },
    {
      id: "current_driver",
      header: "Driver",
      cell: ({ row }) => (
        <span className="truncate">{dash(row.original.current_driver?.name)}</span>
      ),
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "billable",
      accessorKey: "billable",
      header: "Billable",
      cell: ({ row }) =>
        row.original.billable ? (
          <span>Driver pays</span>
        ) : (
          <span className="text-label-tertiary">Company cost</span>
        ),
      // Billable absorbs the leftover width so Actions sits flush at the right edge.
      meta: { grow: true },
      size: 160,
      minSize: 120,
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <ActionsCell
          device={row.original}
          canUpdate={canUpdate}
          canDelete={canDelete}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
      size: 110,
      minSize: 100,
      enableHiding: false,
      enableSorting: false,
    },
  ];
}
