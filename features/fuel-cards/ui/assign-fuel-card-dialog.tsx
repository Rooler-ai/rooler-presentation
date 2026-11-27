"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import type { FuelCardAssignRequest } from "@/shared/api/generated/models";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { EntitySelect, MonthYearField } from "@/shared/ui";

import {
  useAssignFuelCardMutation,
  useUnassignFuelCardMutation,
} from "../hooks/use-fuel-card-mutations";

const assignSchema = z
  .object({
    assigned_to: z.enum(["driver", "truck"]),
    driver_uuid: z.string().nullable(),
    truck_uuid: z.string().nullable(),
    effective_from: z.string().nullable(),
    note: z.string().trim().max(500).optional(),
  })
  .superRefine((values, ctx) => {
    if (values.assigned_to === "driver" && !values.driver_uuid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["driver_uuid"],
        message: "Pick a driver",
      });
    }
    if (values.assigned_to === "truck" && !values.truck_uuid) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["truck_uuid"], message: "Pick a truck" });
    }
  });

type AssignFormValues = z.infer<typeof assignSchema>;

export interface AssignFuelCardDialogProps {
  cardUuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Hand the card to a driver or a truck. Backend closes the previous holder's
 * window at the same instant, so history stays contiguous; `effective_from`
 * backdates a handover that was recorded late.
 */
export function AssignFuelCardDialog({ cardUuid, open, onOpenChange }: AssignFuelCardDialogProps) {
  const assignMutation = useAssignFuelCardMutation();

  const form = useForm<AssignFormValues>({
    resolver: zodResolver(assignSchema),
    defaultValues: {
      assigned_to: "driver",
      driver_uuid: null,
      truck_uuid: null,
      effective_from: null,
      note: "",
    },
  });

  const assignedTo = form.watch("assigned_to");

  const onSubmit = (values: AssignFormValues) => {
    if (!cardUuid) return;
    const payload: FuelCardAssignRequest = {
      assigned_to: values.assigned_to,
      driver_uuid: values.assigned_to === "driver" ? values.driver_uuid : null,
      truck_uuid: values.assigned_to === "truck" ? values.truck_uuid : null,
      effective_from: values.effective_from || null,
      note: values.note?.trim() ? values.note.trim() : null,
    };
    assignMutation.mutate(
      { cardUuid, data: payload },
      {
        onSuccess: () => {
          toast.success("Card assigned");
          form.reset();
          onOpenChange(false);
        },
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to assign the card")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign card</DialogTitle>
          <DialogDescription>
            A purchase attributes to whoever holds the card when the driver swipes.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="assigned_to"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hand it to</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="driver">Driver</SelectItem>
                      <SelectItem value="truck">Truck</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {assignedTo === "driver" ? (
              <FormField
                control={form.control}
                name="driver_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Driver</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="driver"
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Pick a driver"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : (
              <FormField
                control={form.control}
                name="truck_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Truck</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="truck"
                        // A card can go to any truck — one already carrying a
                        // driver is the normal case, not a blocked one.
                        params={{ allowUnavailable: true }}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Pick a truck"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="grid grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="effective_from"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Holding it since</FormLabel>
                    <FormControl>
                      {/* Month/year only — same entry as the Add card form; a
                          handover's exact day is noise on a card. */}
                      <MonthYearField
                        value={field.value ?? ""}
                        onChange={(value) => field.onChange(value || null)}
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
                {assignMutation.isPending ? "Assigning…" : "Assign card"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export interface UnassignFuelCardDialogProps {
  cardUuid: string | null;
  holderName: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Take the card back — closes the current holder's window. */
export function UnassignFuelCardDialog({
  cardUuid,
  holderName,
  open,
  onOpenChange,
}: UnassignFuelCardDialogProps) {
  const unassignMutation = useUnassignFuelCardMutation();

  const onConfirm = () => {
    if (!cardUuid) return;
    unassignMutation.mutate(
      { cardUuid, data: {} },
      {
        onSuccess: () => {
          toast.success("Card taken back");
          onOpenChange(false);
        },
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Failed to take the card back")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Take the card back</DialogTitle>
          <DialogDescription>
            {holderName ? `${holderName} will no longer hold this card. ` : ""}
            Past purchases stay attributed to whoever held it at the time.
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
            {unassignMutation.isPending ? "Taking back…" : "Take back"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
