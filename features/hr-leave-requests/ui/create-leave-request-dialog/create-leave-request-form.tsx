"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/shared/ui/components/button";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { EntitySelect } from "@/shared/ui/entity-select";
import { DateField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import {
  LEAVE_TRUCK_PLAN_VALUES,
  createLeaveRequestFormSchema,
  type CreateLeaveRequestFormValues,
} from "@/shared/schemas";
import type { LeaveRequestCreate } from "@/shared/api/generated/models";

import { LEAVE_TRUCK_PLAN_LABELS, LEAVE_TYPE_LABELS } from "../../model/type-config";
import { LeaveRequestStatus, LeaveType } from "../../model/types";
import { useCreateLeaveRequestMutation } from "../../hooks/use-leave-request-mutations";

const defaultValues: CreateLeaveRequestFormValues = {
  driver_uuid: "",
  leave_type: LeaveType.vacation,
  start_date: "",
  end_date: "",
  reason: "",
  status: "",
  truck_plan: "",
};

/**
 * No `company_uuid`: a leave request is the driver's and lands in the
 * driver's company (backend default), under any company selection.
 */
function toRequest(values: CreateLeaveRequestFormValues): LeaveRequestCreate {
  return {
    driver_uuid: values.driver_uuid,
    leave_type: values.leave_type as LeaveType,
    start_date: values.start_date,
    end_date: values.end_date,
    reason: values.reason.trim() ? values.reason.trim() : null,
    status: values.status ? (values.status as LeaveRequestStatus) : undefined,
    truck_plan: values.truck_plan
      ? (values.truck_plan as LeaveRequestCreate["truck_plan"])
      : undefined,
  };
}

export interface CreateLeaveRequestFormProps {
  onCancel: () => void;
  onCreated?: () => void;
  className?: string;
}

export function CreateLeaveRequestForm({
  onCancel,
  onCreated,
  className,
}: CreateLeaveRequestFormProps) {
  const mutation = useCreateLeaveRequestMutation();

  const form = useForm<CreateLeaveRequestFormValues>({
    resolver: zodResolver(
      createLeaveRequestFormSchema,
    ) as unknown as Resolver<CreateLeaveRequestFormValues>,
    defaultValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const isBusy = mutation.isPending || form.formState.isSubmitting;
  const startDate = form.watch("start_date");

  const handleValidSubmit = async (values: CreateLeaveRequestFormValues) => {
    try {
      await mutation.mutateAsync(toRequest(values));
      showSuccessToast("Leave request created");
      onCreated?.();
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not create the leave request.");
    }
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleValidSubmit)}
        className={cn("flex flex-col gap-6", className)}
      >
        <div className="space-y-4">
          <FormField
            control={form.control}
            name="driver_uuid"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Driver <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <EntitySelect
                    entityType="driver"
                    triggerId="driver_uuid"
                    value={field.value || null}
                    onChange={(uuid) => field.onChange(uuid ?? "")}
                    placeholder="Select a driver"
                    allowNone={false}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="leave_type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Type <span className="text-destructive">*</span>
                </FormLabel>
                <Select value={field.value || ""} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger id="leave_type">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {(Object.values(LeaveType) as LeaveType[]).map((t) => (
                      <SelectItem key={t} value={t}>
                        {LEAVE_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="start_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    From <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <DateField
                      id="start_date"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Start date"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="end_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    To <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <DateField
                      id="end_date"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="End date"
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
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select value={field.value || ""} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger id="status">
                      <SelectValue placeholder="Pending (default)" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value={LeaveRequestStatus.pending}>Pending</SelectItem>
                    <SelectItem value={LeaveRequestStatus.approved}>
                      Approved (already decided)
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="truck_plan"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Truck during the leave</FormLabel>
                <Select value={field.value || ""} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger id="truck_plan">
                      <SelectValue placeholder="Not decided yet" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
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
                  <Textarea
                    {...field}
                    id="reason"
                    placeholder="Optional note about the leave…"
                    rows={3}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
            Cancel
          </Button>
          <Button type="submit" disabled={isBusy} className="flex-1">
            {isBusy ? (
              <>
                <Spinner className="mr-2" />
                Creating…
              </>
            ) : (
              "Create Leave Request"
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
