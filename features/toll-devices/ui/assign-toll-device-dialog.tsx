"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import type { TollDeviceAssignRequest } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { DateField, EntitySelect } from "@/shared/ui";

import {
  useAssignTollDeviceMutation,
  useUnassignTollDeviceMutation,
} from "../hooks/use-toll-device-mutations";

const assignSchema = z.object({
  truck_uuid: z.string().min(1, "Pick a truck"),
  driver_uuid: z.string().nullable(),
  effective_from: z.string().nullable(),
  note: z.string().trim().max(500).optional(),
});

type AssignFormValues = z.infer<typeof assignSchema>;

export interface AssignTollDeviceDialogProps {
  deviceUuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Mount the transponder on a truck. Tolls attribute to the truck carrying the
 * tag first, plate second, so the truck is required; the driver just follows
 * along for the record. Backend closes the previous mount's window at the
 * same instant, so history stays contiguous — `effective_from` backdates a
 * mount that was recorded late.
 */
export function AssignTollDeviceDialog({
  deviceUuid,
  open,
  onOpenChange,
}: AssignTollDeviceDialogProps) {
  const assignMutation = useAssignTollDeviceMutation();
  // The tag is organization-wide, but the driver riding with it works for the
  // truck's company: once a truck is picked, the driver list is that company's.
  const [truckCompanyUuid, setTruckCompanyUuid] = useState<string | null>(null);

  const form = useForm<AssignFormValues>({
    resolver: zodResolver(assignSchema),
    defaultValues: {
      truck_uuid: "",
      driver_uuid: null,
      effective_from: null,
      note: "",
    },
  });

  const onSubmit = (values: AssignFormValues) => {
    if (!deviceUuid) return;
    const payload: TollDeviceAssignRequest = {
      truck_uuid: values.truck_uuid,
      driver_uuid: values.driver_uuid,
      effective_from: values.effective_from || null,
      note: values.note?.trim() ? values.note.trim() : null,
    };
    assignMutation.mutate(
      { deviceUuid, data: payload },
      {
        onSuccess: () => {
          toast.success("Transponder assigned");
          form.reset();
          setTruckCompanyUuid(null);
          onOpenChange(false);
        },
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Failed to assign the transponder")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign transponder</DialogTitle>
          <DialogDescription>
            Pick the truck carrying this tag. Crossings match to it first, plate second.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="truck_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Truck</FormLabel>
                  <FormControl>
                    <EntitySelect
                      entityType="truck"
                      // The tag rides along with the truck — a truck already
                      // carrying a driver is the normal case, not a blocked one.
                      params={{ allowUnavailable: true }}
                      value={field.value}
                      onChange={field.onChange}
                      onSelect={(option) => {
                        const next = option?.company?.uuid ?? null;
                        // A driver picked for another company's truck would not fit.
                        if (next !== truckCompanyUuid) form.setValue("driver_uuid", null);
                        setTruckCompanyUuid(next);
                      }}
                      placeholder="Pick a truck"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="driver_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Driver (optional)</FormLabel>
                  <FormControl>
                    <EntitySelect
                      entityType="driver"
                      params={{ companyUuid: truckCompanyUuid }}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Follows the truck if left empty"
                      allowNone
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="effective_from"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mounted since</FormLabel>
                    <FormControl>
                      <DateField
                        value={field.value ?? ""}
                        onChange={(value) => field.onChange(value || null)}
                        placeholder="Defaults to today"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="note"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Note</FormLabel>
                    <FormControl>
                      <Input placeholder="Optional" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={assignMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={assignMutation.isPending}>
                {assignMutation.isPending ? "Assigning…" : "Assign transponder"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export interface UnassignTollDeviceDialogProps {
  deviceUuid: string | null;
  truckLabel: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Take the transponder off its truck — closes the current mount's window. */
export function UnassignTollDeviceDialog({
  deviceUuid,
  truckLabel,
  open,
  onOpenChange,
}: UnassignTollDeviceDialogProps) {
  const unassignMutation = useUnassignTollDeviceMutation();

  const onConfirm = () => {
    if (!deviceUuid) return;
    unassignMutation.mutate(
      { deviceUuid, data: {} },
      {
        onSuccess: () => {
          toast.success("Transponder unassigned");
          onOpenChange(false);
        },
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Failed to unassign the transponder")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Take the transponder off</DialogTitle>
          <DialogDescription>
            {truckLabel ? `${truckLabel} will no longer carry this tag. ` : ""}
            Past crossings stay attributed to whoever carried it at the time.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={unassignMutation.isPending}
          >
            Cancel
          </Button>
          <Button type="button" onClick={onConfirm} disabled={unassignMutation.isPending}>
            {unassignMutation.isPending ? "Taking off…" : "Take off"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
