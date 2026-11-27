"use client";

import { useEffect, useState } from "react";

import { getErrorMessage } from "@/shared/lib/errors";
import { floatingFieldMultiClassName, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Spinner } from "@/shared/ui/components/spinner";
import { EntitySelect } from "@/shared/ui/entity-select/entity-select";

import { useUpdatePtiScheduleMutation } from "../hooks/use-pti-schedules";
import type { PTIScheduleRead } from "../model/types";

export interface AddScheduleDriverDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule: PTIScheduleRead | null;
}

/**
 * "Add drivers" for a recurring schedule (Figma 2362:40885). The schedule targets
 * a driver list, and `PATCH /fleet/pti-schedules/{uuid}` takes the whole list —
 * so this appends the picks to the drivers already on the record.
 */
export function AddScheduleDriverDialog({
  open,
  onOpenChange,
  schedule,
}: AddScheduleDriverDialogProps) {
  const [driverUuids, setDriverUuids] = useState<string[]>([]);
  const updateMutation = useUpdatePtiScheduleMutation();

  useEffect(() => {
    if (open) setDriverUuids([]);
  }, [open]);

  const handleSave = async () => {
    if (!schedule || driverUuids.length === 0) return;
    const current = (schedule.drivers ?? []).map((driver) => driver.uuid);
    const added = driverUuids.filter((uuid) => !current.includes(uuid));
    if (added.length === 0) {
      showErrorToast(
        driverUuids.length === 1
          ? "That driver is already on this schedule"
          : "Those drivers are already on this schedule",
      );
      return;
    }
    try {
      await updateMutation.mutateAsync({
        uuid: schedule.uuid,
        data: { driver_uuids: [...current, ...added] },
      });
      showSuccessToast(added.length === 1 ? "Driver added" : `${added.length} drivers added`);
      onOpenChange(false);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex w-[440px] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[440px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            Add drivers
          </DialogTitle>
          <DialogClose className="cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        {/* Room under the field for the dropdown: the list is a floating layer, so
            in a body sized to the field alone it opens straight over the footer. */}
        <div className="min-h-[280px] border-b border-line p-4">
          {/* Same 50px frame as the Add PTI modal's fields — it grows with chips. */}
          <EntitySelect
            entityType="driver"
            multiple
            value={driverUuids}
            onChange={setDriverUuids}
            // The schedule's company only — another company's driver is a 400.
            params={{ companyUuid: schedule?.company.uuid ?? null }}
            placeholder="Select drivers"
            className={floatingFieldMultiClassName}
          />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 p-4">
          <Button
            type="button"
            variant="outline"
            disabled={updateMutation.isPending}
            onClick={() => onOpenChange(false)}
            className="h-9 w-[100px] cursor-pointer rounded-[10px] shadow-none"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={updateMutation.isPending || driverUuids.length === 0}
            onClick={() => void handleSave()}
            className="h-9 w-[100px] cursor-pointer rounded-[10px] shadow-none"
          >
            {updateMutation.isPending ? <Spinner className="size-4" /> : "Add"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
