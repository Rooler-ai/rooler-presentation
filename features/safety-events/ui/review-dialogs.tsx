"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";

import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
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
import { Textarea } from "@/shared/ui/components/textarea";

import {
  COACHING_METHOD_OPTIONS,
  DISMISS_REASON_OPTIONS,
  coachedFormSchema,
  dismissFormSchema,
  type CoachedFormValues,
  type DismissFormValues,
} from "../model/review";

interface ReviewDialogProps<TValues> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Resolves when saved; the dialog closes then. Rejections stay open (the hook toasts). */
  onSubmit: (values: TValues) => Promise<unknown>;
  isPending: boolean;
  /** Number of alerts the action applies to (the whole group). */
  alertCount: number;
}

const groupNote = (count: number) =>
  count > 1 ? `This applies to all ${count} alerts of this event.` : null;

const FOOTER_BUTTON = "h-9 rounded-[10px]";

/** "Coached": how, and a note of 10+ characters the driver sees in the app. */
export function CoachedDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
  alertCount,
}: ReviewDialogProps<CoachedFormValues>) {
  const formId = "safety-event-coached-form";
  const form = useForm<CoachedFormValues>({
    resolver: zodResolver(coachedFormSchema) as unknown as Resolver<CoachedFormValues>,
    defaultValues: { method: undefined, note: "" },
  });

  useEffect(() => {
    if (!open) form.reset({ method: undefined, note: "" });
  }, [open, form]);

  const submit = (values: CoachedFormValues) =>
    onSubmit(values).then(
      () => onOpenChange(false),
      () => undefined,
    );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Mark as coached"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className={FOOTER_BUTTON}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} className={FOOTER_BUTTON} disabled={isPending}>
            {isPending ? "Saving…" : "Mark as coached"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="method"
            render={({ field }) => (
              <FormItem>
                <FormLabel>How did you coach?</FormLabel>
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose a method" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {COACHING_METHOD_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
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
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Coaching note</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    placeholder="Watched the clip together, agreed to leave more room when cones start."
                    className="min-h-24 resize-none"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="text-sm/5 text-label-tertiary">
            The driver gets this note in the app (and in Telegram when linked) and acknowledges it.{" "}
            {groupNote(alertCount)}
          </p>
        </form>
      </Form>
    </FormModal>
  );
}

/** "Dismiss": a reason, and an internal note the driver never sees. */
export function DismissDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
  alertCount,
}: ReviewDialogProps<DismissFormValues>) {
  const formId = "safety-event-dismiss-form";
  const form = useForm<DismissFormValues>({
    resolver: zodResolver(dismissFormSchema) as unknown as Resolver<DismissFormValues>,
    defaultValues: { reason: undefined, note: "" },
  });

  useEffect(() => {
    if (!open) form.reset({ reason: undefined, note: "" });
  }, [open, form]);

  const submit = (values: DismissFormValues) =>
    onSubmit(values).then(
      () => onOpenChange(false),
      () => undefined,
    );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Dismiss the event"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className={FOOTER_BUTTON}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} className={FOOTER_BUTTON} disabled={isPending}>
            {isPending ? "Saving…" : "Dismiss"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Reason</FormLabel>
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose a reason" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {DISMISS_REASON_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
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
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Internal note (optional)</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    placeholder="The video shows nothing wrong."
                    className="min-h-20 resize-none"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="text-sm/5 text-label-tertiary">
            The note stays inside Rooler; the driver doesn’t see it. A dismissed event stops
            counting in the driver’s safety score. {groupNote(alertCount)}
          </p>
        </form>
      </Form>
    </FormModal>
  );
}
