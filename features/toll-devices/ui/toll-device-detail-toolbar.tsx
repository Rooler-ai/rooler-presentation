"use client";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { useState } from "react";
import { Ban, ChevronDown } from "lucide-react";

import type { TollDeviceRead, TollDeviceStatus } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconArrowNarrowLeft, IconEdit02, IconShare06, IconTrash01 } from "@/shared/ui/icons";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { useUpdateTollDeviceMutation } from "../hooks/use-toll-device-mutations";
import { TOLL_DEVICE_STATUS_LABELS, TOLL_DEVICE_STATUS_VALUES } from "../model/labels";

export interface TollDeviceDetailToolbarProps {
  device: TollDeviceRead;
  onBack: () => void;
  onReassign: () => void;
  onTakeOff: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const actionButtonClassName = "h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none";

/**
 * Transponder detail header — the fuel card page's `FuelCardDetailToolbar`
 * pattern: back + number on the left, status changer, mount actions and the
 * edit/delete pair on the right.
 */
export function TollDeviceDetailToolbar({
  device,
  onBack,
  onReassign,
  onTakeOff,
  onEdit,
  onDelete,
}: TollDeviceDetailToolbarProps) {
  const updateMutation = useUpdateTollDeviceMutation();
  const [statusOpen, setStatusOpen] = useState(false);
  // Status, mount moves and edit all PATCH the device; delete is its own right.
  const canUpdate = useCan(PERMISSIONS.TOLL_DEVICE_UPDATE);

  const title = device.nickname?.trim() || device.device_number;
  const isMounted = Boolean(device.current_truck);

  const changeStatus = (status: TollDeviceStatus) => {
    if (status === device.status) return;
    updateMutation.mutate(
      { deviceUuid: device.uuid, data: { status } },
      {
        onSuccess: () =>
          showSuccessToast(`Transponder marked ${TOLL_DEVICE_STATUS_LABELS[status]}`),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Failed to update the transponder")),
      },
    );
  };

  return (
    <header className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-4 py-3">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to transponders"
          className="shrink-0 cursor-pointer text-label"
        >
          <IconArrowNarrowLeft className="size-6" aria-hidden />
        </button>
        <h1 className="truncate text-xl leading-8 font-medium text-label">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {/* Status split button — the label is the current status, the chevron
            opens the rest of the lifecycle. */}
        <DropdownMenu open={statusOpen} onOpenChange={setStatusOpen}>
          <div className="flex h-9 items-center overflow-hidden rounded-[10px] border border-line bg-surface">
            <span className="px-3 text-sm font-medium text-label">
              {TOLL_DEVICE_STATUS_LABELS[device.status] ?? device.status}
            </span>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Change transponder status"
                disabled={!canUpdate || updateMutation.isPending}
                className="flex h-full w-9 cursor-pointer items-center justify-center border-l border-line disabled:opacity-60"
              >
                <ChevronDown className="size-4 text-label" aria-hidden />
              </button>
            </DropdownMenuTrigger>
          </div>
          <DropdownMenuContent align="end" className="w-40">
            {TOLL_DEVICE_STATUS_VALUES.map((status) => (
              <DropdownMenuItem
                key={status}
                onSelect={() => changeStatus(status)}
                className={cn(status === device.status && "font-semibold")}
              >
                {TOLL_DEVICE_STATUS_LABELS[status]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="outline"
          className={actionButtonClassName}
          onClick={onReassign}
          disabled={!canUpdate}
        >
          <IconShare06 className="size-4" aria-hidden />
          Reassign
        </Button>
        <Button
          variant="outline"
          className={actionButtonClassName}
          onClick={onTakeOff}
          disabled={!canUpdate || !isMounted}
          title={isMounted ? undefined : "This transponder isn't mounted"}
        >
          <Ban className="size-4" aria-hidden />
          Take off
        </Button>
        <Can permission={PERMISSIONS.TOLL_DEVICE_UPDATE}>
          <Button
            variant="outline"
            className={cn(actionButtonClassName, "px-3")}
            onClick={onEdit}
            aria-label="Edit transponder"
          >
            <IconEdit02 className="size-4" aria-hidden />
          </Button>
        </Can>
        <Can permission={PERMISSIONS.TOLL_DEVICE_DELETE}>
          <Button
            variant="outline"
            className={cn(actionButtonClassName, "px-3")}
            onClick={onDelete}
            aria-label="Delete transponder"
          >
            <IconTrash01 className="size-4" aria-hidden />
          </Button>
        </Can>
      </div>
    </header>
  );
}
