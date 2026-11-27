"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { FormModal, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Textarea } from "@/shared/ui/components/textarea";

import { useMarkInspectionOursMutation } from "../hooks/use-board-mutations";
import { markOursFormSchema, type MarkOursFormValues } from "../model/mark-ours-schema";

const FORM_ID = "inspection-mark-ours-form";

/**
 * "Mark as ours" on a not-ours card (G15: no design) — the reason dialog for
 * `POST …/mark-ours`. A 409 / 422 shows the server's message as sent.
 */
export function MarkOursDialog({
  inspectionUuid,
  onOpenChange,
}: {
  inspectionUuid: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const mutation = useMarkInspectionOursMutation();
  const form = useForm<MarkOursFormValues>({
    resolver: zodResolver(markOursFormSchema) as unknown as Resolver<MarkOursFormValues>,
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    if (inspectionUuid) form.reset({ reason: "" });
  }, [inspectionUuid, form]);

  const onSubmit = (values: MarkOursFormValues) => {
    if (!inspectionUuid) return;
    mutation.mutate(
      { inspectionUuid, reason: values.reason },
      {
        onSuccess: () => {
          showSuccessToast("Marked as ours. It counts on your record again.");
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <FormModal
      open={inspectionUuid !== null}
      onOpenChange={onOpenChange}
      title="Mark as ours"
      keepOnOutsidePress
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
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={mutation.isPending}
          >
            Mark as ours
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <p className="text-sm/5 text-label-secondary">
            Rooler flagged this inspection as not your truck. If it is yours, it goes back on your
            record and the not-ours card clears.
          </p>
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Why it’s ours</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    placeholder="The truck was on a short-term lease under our USDOT that week."
                    className="min-h-20 resize-none"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormModal>
  );
}
