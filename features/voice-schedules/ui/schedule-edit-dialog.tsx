"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { CallScheduleFields, unwrapProviderError } from "@/entities/voice-assistant";
import { getErrorMessage } from "@/shared/lib/errors";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Switch } from "@/shared/ui/components/switch";

import { useUpdateScheduleMutation } from "../hooks/use-schedule-mutations";
import {
  scheduleEditFormSchema,
  scheduleEditFormToUpdate,
  scheduleToEditForm,
  type ScheduleEditFormValues,
} from "../model/schedule-edit-form-schema";
import type { CallScheduleRead } from "../model/types";

export interface ScheduleEditDialogProps {
  schedule: CallScheduleRead | null;
  onClose: () => void;
}

/** Name, cadence and active flag of one schedule; recipients / call type are fixed at creation. */
export function ScheduleEditDialog({ schedule, onClose }: ScheduleEditDialogProps) {
  const updateMutation = useUpdateScheduleMutation();
  const form = useForm<ScheduleEditFormValues>({
    resolver: zodResolver(scheduleEditFormSchema) as unknown as Resolver<ScheduleEditFormValues>,
    defaultValues: schedule ? scheduleToEditForm(schedule) : undefined,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (schedule) form.reset(scheduleToEditForm(schedule));
  }, [schedule, form]);

  const handleSubmit = async (values: ScheduleEditFormValues) => {
    if (!schedule) return;
    try {
      await updateMutation.mutateAsync({
        uuid: schedule.uuid,
        data: scheduleEditFormToUpdate(values),
      });
      showSuccessToast("Schedule updated");
      onClose();
    } catch (error) {
      showErrorToast(unwrapProviderError(getErrorMessage(error)) || "Failed to update schedule");
    }
  };

  const isBusy = updateMutation.isPending || form.formState.isSubmitting;

  return (
    <Dialog open={Boolean(schedule)} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit schedule</DialogTitle>
          <DialogDescription>
            {schedule?.assistant?.name ?? "Call type"} · {schedule?.targets_count ?? 0} recipient
            {(schedule?.targets_count ?? 0) === 1 ? "" : "s"}. To change who is called, create a new
            schedule from the call or batch form.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-6">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Name <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} autoComplete="off" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <CallScheduleFields cadenceOnly />
              <FormField
                control={form.control}
                name="is_active"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel className="text-sm">Active</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Paused schedules keep their settings but never run.
                      </p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={isBusy}>
                Cancel
              </Button>
              <Button type="submit" disabled={isBusy}>
                {isBusy ? "Saving…" : "Save"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
