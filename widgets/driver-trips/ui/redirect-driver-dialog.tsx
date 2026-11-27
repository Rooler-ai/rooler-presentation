"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useRedirectDriverMutation } from "@/features/loads/hooks";
import { redirectDriverFormSchema, type RedirectDriverFormValues } from "@/shared/schemas";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";

export interface RedirectDriverTarget {
  driverUuid: string;
  fromLoadUuid: string;
  fromLoadNumber: string;
  toLoadUuid: string;
  toLoadNumber: string;
}

export interface RedirectDriverDialogProps {
  target: RedirectDriverTarget | null;
  onOpenChange: (open: boolean) => void;
  /** Fired once the redirect actually goes through — not on plain cancel/close. */
  onSuccess?: () => void;
}

/**
 * Confirms a driver redirect (`POST /drivers/{uuid}/redirect`): closes their
 * current trip and dispatches the destination load's trip in its place. The
 * backend refuses the swap with a 409 if a pickup already happened on the
 * current load unless `force_after_pickup` is set — surfaced here as its own
 * switch rather than guessed at, since only the backend knows pickup state.
 */
export function RedirectDriverDialog({
  target,
  onOpenChange,
  onSuccess,
}: RedirectDriverDialogProps) {
  const open = target !== null;
  const redirectMutation = useRedirectDriverMutation();

  const form = useForm<RedirectDriverFormValues>({
    resolver: zodResolver(redirectDriverFormSchema),
    defaultValues: { reason: "", force_after_pickup: false },
  });

  useEffect(() => {
    if (open) form.reset({ reason: "", force_after_pickup: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = form.handleSubmit((values) => {
    if (!target) return;
    redirectMutation.mutate(
      {
        driverUuid: target.driverUuid,
        fromLoadUuid: target.fromLoadUuid,
        toLoadUuid: target.toLoadUuid,
        reason: values.reason,
        forceAfterPickup: values.force_after_pickup,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          onSuccess?.();
        },
      },
    );
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !redirectMutation.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Redirect driver</DialogTitle>
          <DialogDescription>
            {target
              ? `Pull the driver off ${target.fromLoadNumber} and put them on ${target.toLoadNumber} instead.`
              : null}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      autoFocus
                      rows={3}
                      placeholder="e.g. Higher-priority load came in closer to the driver"
                      disabled={redirectMutation.isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="force_after_pickup"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border border-line p-3">
                  <div className="flex flex-col gap-0.5 pr-3">
                    <FormLabel className="text-sm font-medium">Freight already picked up</FormLabel>
                    <FormDescription>
                      Confirms the current load&apos;s freight is on the trailer — required to
                      redirect past a completed pickup.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={redirectMutation.isPending}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={redirectMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={redirectMutation.isPending}>
                {redirectMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
                Redirect
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
