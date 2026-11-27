"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { holdLoadFormSchema, type HoldLoadFormValues } from "@/shared/schemas";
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
import { Input } from "@/shared/ui/components/input";
import { Switch } from "@/shared/ui/components/switch";

import { useHoldLoadMutation } from "../../hooks";

export interface HoldLoadDialogProps {
  loadUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * "Mark as holding" — parks the load with a reason, optionally freezing it.
 *
 * It is the plain load PATCH underneath (`on_hold` / `hold_reason` /
 * `should_lock`), so a load already frozen by an invoice or a settlement
 * answers with the 409 that names its holder; the mutation shows that sentence.
 */
export function HoldLoadDialog({ loadUuid, open, onOpenChange }: HoldLoadDialogProps) {
  const holdMutation = useHoldLoadMutation();

  const form = useForm<HoldLoadFormValues>({
    resolver: zodResolver(holdLoadFormSchema),
    defaultValues: { hold_reason: "", should_lock: false },
  });

  /* Reopening must never inherit the previous reason — a stale one would be
     saved verbatim onto the next hold. */
  useEffect(() => {
    if (open) form.reset({ hold_reason: "", should_lock: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = form.handleSubmit((values) => {
    holdMutation.mutate(
      {
        loadId: loadUuid,
        onHold: true,
        holdReason: values.hold_reason,
        shouldLock: values.should_lock,
      },
      { onSuccess: () => onOpenChange(false) },
    );
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !holdMutation.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mark as holding</DialogTitle>
          <DialogDescription>
            The load stays in its current status and gets a Hold badge everyone can see.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="hold_reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoFocus
                      placeholder="e.g. Waiting on a corrected rate confirmation"
                      disabled={holdMutation.isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="should_lock"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border border-line p-3">
                  <div className="flex flex-col gap-0.5 pr-3">
                    <FormLabel className="text-sm font-medium">Lock the load</FormLabel>
                    {/* Off by default on purpose: most holds exist so somebody
                        can fix the load, and a lock blocks exactly those edits.
                        Turn it on for a dispute or a legal hold. */}
                    <FormDescription>
                      Freezes the load and its stops against every edit until the hold is lifted.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={holdMutation.isPending}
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
                disabled={holdMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={holdMutation.isPending}>
                {holdMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
                Put on hold
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
