"use client";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { useState, type ReactNode } from "react";

import type { TollDeviceRead } from "@/shared/api/generated/models";
import { ConfirmDialog } from "@/shared/ui";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { useDeleteTollDeviceMutation } from "../hooks/use-toll-device-mutations";
import { AssignTollDeviceDialog, UnassignTollDeviceDialog } from "./assign-toll-device-dialog";
import { TollDeviceDetailToolbar } from "./toll-device-detail-toolbar";
import { TollDeviceFormDialog } from "./toll-device-form-dialog";
import { TollDeviceSidePanel } from "./toll-device-side-panel";

export interface TollDeviceDetailProps {
  device: TollDeviceRead;
  /** Back to the transponders list — the caller owns routing. */
  onBack: () => void;
  /** Where to go once the device is gone (defaults to `onBack`). */
  onDeleted?: () => void;
  /** The device's crossings — injected from the app layer. */
  transactionsSlot: ReactNode;
}

/**
 * Transponder detail page — the fuel card page's `FuelCardDetail` pattern:
 * crossings on the left, the device itself with mount history on the right,
 * and the whole lifecycle (status, reassign, take off, edit, delete) in the
 * header.
 */
export function TollDeviceDetail({
  device,
  onBack,
  onDeleted,
  transactionsSlot,
}: TollDeviceDetailProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [unassignOpen, setUnassignOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const deleteMutation = useDeleteTollDeviceMutation();

  const handleDelete = () => {
    deleteMutation.mutate(device.uuid, {
      onSuccess: () => {
        showSuccessToast("Transponder deleted");
        setDeleteOpen(false);
        (onDeleted ?? onBack)();
      },
      onError: (error) =>
        showErrorToast(getApiErrorMessage(error, "Failed to delete the transponder")),
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TollDeviceDetailToolbar
        device={device}
        onBack={onBack}
        onReassign={() => setAssignOpen(true)}
        onTakeOff={() => setUnassignOpen(true)}
        onEdit={() => setEditOpen(true)}
        onDelete={() => setDeleteOpen(true)}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden xl:flex-row">
        <section className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
          <h2 className="shrink-0 text-lg leading-6 font-semibold text-label">Crossings</h2>
          {transactionsSlot}
        </section>

        <aside className="flex min-h-0 shrink-0 flex-col overflow-y-auto border-line xl:w-[401px] xl:border-l">
          <TollDeviceSidePanel device={device} />
        </aside>
      </div>

      <TollDeviceFormDialog open={editOpen} onOpenChange={setEditOpen} device={device} />
      <AssignTollDeviceDialog
        deviceUuid={device.uuid}
        open={assignOpen}
        onOpenChange={setAssignOpen}
      />
      <UnassignTollDeviceDialog
        deviceUuid={device.uuid}
        truckLabel={device.current_truck?.truck_number ?? null}
        open={unassignOpen}
        onOpenChange={setUnassignOpen}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        contentClassName="sm:max-w-sm"
        title="Delete this transponder?"
        description={
          <>
            {device.nickname?.trim()
              ? `“${device.nickname}” `
              : `Transponder ${device.device_number} `}
            and its mount history will be removed. This cannot be undone.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        variant="default"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
