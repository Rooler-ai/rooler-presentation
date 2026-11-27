"use client";

import { useEffect, useState } from "react";

import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { EntitySelect } from "@/shared/ui/entity-select";

import { useAssignSafetyEventDriver } from "../hooks/use-safety-events";

/**
 * "Assign driver": gives an event the provider sent with no driver (or the
 * wrong one) to a company driver. Both drivers' scores are recomputed.
 */
export function AssignDriverDialog({
  eventUuid,
  currentDriverUuid,
  alertCount,
  open,
  onOpenChange,
}: {
  eventUuid: string;
  currentDriverUuid: string | null;
  alertCount: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [driverUuid, setDriverUuid] = useState<string | null>(null);
  const assign = useAssignSafetyEventDriver(eventUuid);

  useEffect(() => {
    if (!open) setDriverUuid(null);
  }, [open]);

  const unchanged = !driverUuid || driverUuid === currentDriverUuid;

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Assign driver"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 rounded-[10px]"
            disabled={unchanged || assign.isPending}
            onClick={() =>
              driverUuid &&
              assign.mutate({ driver_uuid: driverUuid }, { onSuccess: () => onOpenChange(false) })
            }
          >
            {assign.isPending ? "Assigning…" : "Assign"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <EntitySelect
          entityType="driver"
          value={driverUuid}
          onChange={setDriverUuid}
          placeholder="Choose a driver"
        />
        <p className="text-sm/5 text-label-tertiary">
          {alertCount > 1 ? `The event and its ${alertCount} alerts move` : "The event moves"} to
          this driver. Both drivers’ safety scores are recalculated.
        </p>
      </div>
    </FormModal>
  );
}
