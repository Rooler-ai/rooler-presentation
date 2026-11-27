"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { getApiErrorMessage } from "@/shared/lib/errors";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Label } from "@/shared/ui/components/label";
import { EntitySelect } from "@/shared/ui";

import { useChargeTollMutation } from "../hooks/use-toll-mutations";

export interface ChargeTollDialogProps {
  tollUuid: string | null;
  /**
   * The toll's company — the charge lands on a balance in it, so the picker
   * lists only its drivers. An unassigned toll cannot be charged: its Charge
   * button never opens this dialog.
   */
  companyUuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Picks the driver to charge. Only reached when the toll resolved to a truck but
 * not to a person (no assignment covering the crossing) — `POST /charge` requires
 * `driver_uuid` in that case, and charging the wrong driver moves real money.
 */
export function ChargeTollDialog({
  tollUuid,
  companyUuid,
  open,
  onOpenChange,
}: ChargeTollDialogProps) {
  const chargeMutation = useChargeTollMutation();
  const [driverUuid, setDriverUuid] = useState<string | null>(null);

  const onConfirm = () => {
    if (!tollUuid || !driverUuid) return;
    chargeMutation.mutate(
      { tollUuid, data: { driver_uuid: driverUuid } },
      {
        onSuccess: () => {
          toast.success("Charged to the driver's balance");
          setDriverUuid(null);
          onOpenChange(false);
        },
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to charge the toll")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Charge to a driver</DialogTitle>
          <DialogDescription>
            No driver is attached to this toll yet. The charge lands on the balance you pick here.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="charge-driver">Driver</Label>
          <EntitySelect
            entityType="driver"
            value={driverUuid}
            onChange={setDriverUuid}
            placeholder="Pick a driver"
            triggerId="charge-driver"
            params={{ companyUuid }}
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={chargeMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={!driverUuid || chargeMutation.isPending}
          >
            {chargeMutation.isPending ? "Charging…" : "Charge"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
