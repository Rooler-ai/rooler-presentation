"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Resolver } from "react-hook-form";

import {
  LEAVE_TRUCK_PLAN_VALUES,
  editLeaveFormSchema,
  type EditLeaveFormValues,
} from "@/shared/schemas";
import { DateField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

import { useUpdateLeaveRequestMutation } from "../../hooks/use-leave-request-mutations";
import { canEditLeaveStart } from "../../lib/leave-actions";
import { editLeaveDefaults, toLeaveUpdate } from "../../lib/leave-forms";
import { LEAVE_TRUCK_PLAN_LABELS } from "../../model/type-config";
import type { LeaveRequestRead } from "../../model/types";

/** A Radix select can't hold "". */
const NO_PLAN = "__none__";

export function EditLeaveDialog({
  request,
  onClose,
}: {
  request: LeaveRequestRead;
  onClose: () => void;
}) {
  const mutation = useUpdateLeaveRequestMutation();
  const startEditable = canEditLeaveStart(request);
  const form = useForm<EditLeaveFormValues>({
    resolver: zodResolver(editLeaveFormSchema) as unknown as Resolver<EditLeaveFormValues>,
    defaultValues: editLeaveDefaults(request),
  });
  const startDate = form.watch("start_date");

  const submit = form.handleSubmit(async (values) => {
    const data = toLeaveUpdate(values, request, startEditable);
    if (Object.keys(data).length === 0) {
      onClose();
      return;
    }
    try {
      await mutation.mutateAsync({ uuid: request.uuid, data });
      showSuccessToast("Leave updated");
      onClose();
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not update the leave.");
    }
  });

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit leave</DialogTitle>
          <DialogDescription>{request.driver?.full_name?.trim() || "Driver"}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>From</FormLabel>
                    <FormControl>
                      <DateField
                        id="edit_start_date"
                        value={field.value}
                        onChange={field.onChange}
                        disabled={!startEditable}
                      />
                    </FormControl>
                    {startEditable ? null : (
                      <FormDescription>The leave already started.</FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="end_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expected return</FormLabel>
                    <FormControl>
                      <DateField
                        id="edit_end_date"
                        value={field.value}
                        onChange={field.onChange}
                        min={startDate || undefined}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="truck_plan"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Truck during the leave</FormLabel>
                  <Select
                    value={field.value || NO_PLAN}
                    onValueChange={(v) => field.onChange(v === NO_PLAN ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger id="edit_truck_plan">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NO_PLAN}>Not decided yet</SelectItem>
                      {LEAVE_TRUCK_PLAN_VALUES.map((plan) => (
                        <SelectItem key={plan} value={plan}>
                          {LEAVE_TRUCK_PLAN_LABELS[plan]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>
                  <FormControl>
                    <Textarea {...field} id="edit_reason" rows={3} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? <Spinner className="mr-2" /> : null}
                Save
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
