"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { toIsoDate } from "@/shared/lib/format";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Textarea } from "@/shared/ui/components/textarea";
import { DateField, EntitySelect } from "@/shared/ui";
import { useTruckTelematics } from "@/shared/hooks";

import { useCompleteMaintenanceMutation } from "../../hooks/use-maintenance-mutations";
import { useMaintenanceDetailQuery } from "../../hooks/use-maintenance-detail-query";

function todayIso() {
  // The viewer's own calendar day: through UTC it is already tomorrow on a US evening.
  return toIsoDate(new Date());
}

export interface CompleteServiceDialogProps {
  maintenanceUuid: string | null;
  open: boolean;
  onClose: () => void;
}

/**
 * "Mark serviced" dialog — logs a maintenance record (service date + optional
 * odometer/note). Recurring items advance their next due date/mileage server-side.
 */
export function CompleteServiceDialog({
  maintenanceUuid,
  open,
  onClose,
}: CompleteServiceDialogProps) {
  const complete = useCompleteMaintenanceMutation();
  // Detail (shared cache) + live truck telematics give the current odometer to
  // pre-fill the reading — prefer the live telematics value when available.
  const { data: maintenance } = useMaintenanceDetailQuery(open ? maintenanceUuid : null);
  const truckUuid = maintenance?.truck?.uuid ?? null;
  const { data: telematics } = useTruckTelematics(open ? truckUuid : null);
  const currentOdometer =
    telematics?.odometer != null
      ? String(telematics.odometer)
      : (maintenance?.current_odometer ?? "");

  const [date, setDate] = useState(todayIso);
  const [odometer, setOdometer] = useState("");
  const [note, setNote] = useState("");
  const [workOrderUuid, setWorkOrderUuid] = useState<string | null>(null);

  // Reset the form each time the dialog opens.
  useEffect(() => {
    if (open) {
      setDate(todayIso());
      setOdometer("");
      setNote("");
      setWorkOrderUuid(null);
    }
  }, [open]);

  // Pre-fill the odometer with the current reading once the detail loads — but
  // never clobber a value the user has already typed.
  useEffect(() => {
    if (open && currentOdometer) setOdometer((prev) => prev || String(currentOdometer));
  }, [open, currentOdometer]);

  const submit = () => {
    if (!maintenanceUuid || !date) return;
    complete.mutate(
      {
        uuid: maintenanceUuid,
        data: {
          completed_at: date,
          odometer_at_service: odometer.trim() ? odometer.trim() : null,
          note: note.trim() ? note : null,
          work_order_uuid: workOrderUuid,
        },
      },
      {
        onSuccess: () => {
          toast.success("Service logged");
          onClose();
        },
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to log service")),
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mark serviced</DialogTitle>
          <DialogDescription>
            Log a completed service. Recurring items advance to the next due date/mileage.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="service-date">Service date</Label>
            <DateField id="service-date" value={date} onChange={setDate} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="service-odometer">Odometer (mi)</Label>
            <Input
              id="service-odometer"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              inputMode="numeric"
              placeholder={currentOdometer ? `Current: ${currentOdometer}` : "Optional"}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Work order</Label>
            <EntitySelect
              entityType="work_order"
              // The item's own company's work orders — the service record is filed there.
              params={{ companyUuid: maintenance?.company.uuid ?? null }}
              value={workOrderUuid}
              onChange={setWorkOrderUuid}
              allowNone
              placeholder="Link a work order (optional)"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="service-note">Note</Label>
            <Textarea
              id="service-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Optional"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={complete.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!date || complete.isPending}>
            Log service
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
