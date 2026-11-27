"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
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
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

import { useSetLateReasonMutation } from "../../hooks/use-set-late-reason-mutation";
import {
  LATE_REASONS,
  LATE_REASON_LABELS,
  LATE_REASON_NOTE_MAX,
  NO_LATE_REASON,
  countsAgainstDriver,
  isLateReason,
  lateReasonEffect,
  lateReasonFormSchema,
  lateReasonFormToUpdate,
  lateReasonToFormValues,
  type LateReason,
  type LateReasonFormValues,
} from "../../model/late-reason";
import type { Waypoint } from "../../model/types";

const SAVE_FALLBACK = "Could not save the late reason.";

const REASON_CHOICES: readonly { value: LateReasonFormValues["reason"]; label: string }[] = [
  { value: NO_LATE_REASON, label: "No reason" },
  ...LATE_REASONS.map((reason) => ({ value: reason, label: LATE_REASON_LABELS[reason] })),
];

const reasonOf = (value: LateReasonFormValues["reason"]): LateReason | null =>
  value === NO_LATE_REASON ? null : value;

type LateReasonDialogProps = {
  loadId: string;
  waypoint: Waypoint;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function LateReasonDialog({ loadId, waypoint, open, onOpenChange }: LateReasonDialogProps) {
  const mutation = useSetLateReasonMutation();
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm<LateReasonFormValues>({
    resolver: zodResolver(lateReasonFormSchema),
    defaultValues: lateReasonToFormValues(waypoint.late_reason, waypoint.late_reason_note),
  });
  const reason = useWatch({ control: form.control, name: "reason" });

  // Each opening starts from the stop's saved reason.
  useEffect(() => {
    if (!open) return;
    form.reset(lateReasonToFormValues(waypoint.late_reason, waypoint.late_reason_note));
    setFailure(null);
  }, [open, waypoint.late_reason, waypoint.late_reason_note, form]);

  const submit = form.handleSubmit(async (values) => {
    setFailure(null);
    try {
      await mutation.mutateAsync({
        loadId,
        waypointUuid: waypoint.uuid,
        body: lateReasonFormToUpdate(values),
      });
      showSuccessToast(
        values.reason === NO_LATE_REASON ? "Late reason cleared." : "Late reason saved.",
      );
      onOpenChange(false);
    } catch (error) {
      // 422: the stop has no arrival time yet — the backend's sentence, in the dialog.
      if (httpStatusOf(error) === 422) setFailure(getApiErrorMessage(error, SAVE_FALLBACK));
      showApiErrorToast(error, SAVE_FALLBACK);
    }
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Late reason</DialogTitle>
          <DialogDescription>
            Shipper or receiver, breakdown and dispatch take this stop out of the driver&apos;s
            on-time rate. Driver, other or no reason still count against the driver.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Why was the stop late?</FormLabel>
                  <FormControl>
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={mutation.isPending}
                      className="gap-1"
                    >
                      {REASON_CHOICES.map((choice) => {
                        const id = `late-reason-${choice.value}`;
                        const against = countsAgainstDriver(reasonOf(choice.value));
                        return (
                          <label
                            key={choice.value}
                            htmlFor={id}
                            className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2"
                          >
                            <RadioGroupItem id={id} value={choice.value} />
                            <span className="flex min-w-0 flex-col">
                              <span className="text-sm font-medium text-label">{choice.label}</span>
                              <span
                                className={cn(
                                  "text-xs",
                                  against ? "text-label-tertiary" : "text-accent-green",
                                )}
                              >
                                {lateReasonEffect(reasonOf(choice.value))}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </RadioGroup>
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
                  <FormLabel>Note (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={3}
                      maxLength={LATE_REASON_NOTE_MAX}
                      placeholder="e.g. The receiver's dock was closed until 2 pm"
                      disabled={mutation.isPending || reason === NO_LATE_REASON}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {failure ? (
              <p role="alert" className="text-sm text-accent-red">
                {failure}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
                Save
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export type StopLateReasonProps = {
  loadId: string;
  /** The selected stop of the trip. */
  waypoint: Waypoint;
};

/**
 * The selected stop's late reason, under the Trip tab's stop rows: the current
 * reason and what it does to the driver's on-time rate, and — with
 * `trip:dispatch` — Set / Change to pick one (or clear it) with a note. Only once
 * the stop has an arrival time: before that the backend refuses (422), so the
 * band says when it becomes available instead.
 */
export function StopLateReason({ loadId, waypoint }: StopLateReasonProps) {
  const canDispatch = useCan(PERMISSIONS.TRIP_DISPATCH);
  const [open, setOpen] = useState(false);
  const reason = isLateReason(waypoint.late_reason) ? waypoint.late_reason : null;
  const note = reason ? waypoint.late_reason_note?.trim() : undefined;

  if (!waypoint.arrived_at) {
    if (!canDispatch) return null;
    return (
      <p className="px-1 text-xs text-label-tertiary">
        Late reason: you can set one once the truck arrives at this stop.
      </p>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-card px-3 py-2">
      <div className="flex min-w-0 flex-col gap-0.5 text-[13px] leading-[18px] font-medium">
        <span className="text-label">
          <span className="text-label-tertiary">Late reason: </span>
          {reason ? LATE_REASON_LABELS[reason] : "None"}
          <span
            className={cn(
              "ml-2",
              countsAgainstDriver(reason) ? "text-label-tertiary" : "text-accent-green",
            )}
          >
            {lateReasonEffect(reason)}
          </span>
        </span>
        {note ? <span className="truncate text-label-secondary">{note}</span> : null}
      </div>
      {canDispatch ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="h-8 shrink-0 px-3"
            onClick={() => setOpen(true)}
          >
            {reason ? "Change" : "Set reason"}
          </Button>
          <LateReasonDialog
            loadId={loadId}
            waypoint={waypoint}
            open={open}
            onOpenChange={setOpen}
          />
        </>
      ) : null}
    </div>
  );
}
