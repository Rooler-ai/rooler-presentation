"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { EditTextareaField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useReplaceBinderCodeMutation } from "../../../hooks";
import {
  binderReplaceCodeSchema,
  binderReplaceReason,
  type BinderReplaceCodeValues,
} from "../../../lib/binder-qr";

const FORM_ID = "binder-replace-code-form";

/**
 * "Replace the code" (`truck:update`): revokes the sticker in the cab at once
 * and issues the next version; the next card carries it. A modal rather than
 * `ConfirmDialog` because it holds the optional reason (≤ 500 chars). The
 * server's `message` is the toast; the binder and its QR refetch.
 */
export function BinderQrReplaceDialog({
  truckUuid,
  truckNumber,
  open,
  onOpenChange,
}: {
  truckUuid: string;
  truckNumber: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const replace = useReplaceBinderCodeMutation(truckUuid);
  const form = useForm<BinderReplaceCodeValues>({
    resolver: zodResolver(binderReplaceCodeSchema) as unknown as Resolver<BinderReplaceCodeValues>,
    defaultValues: { reason: "" },
  });

  // Every opening starts blank.
  useEffect(() => {
    if (open) form.reset({ reason: "" });
  }, [open, form]);

  const onSubmit = (values: BinderReplaceCodeValues) => {
    replace.mutate(binderReplaceReason(values), {
      onSuccess: (answer) => {
        showSuccessToast(answer.message);
        onOpenChange(false);
      },
      onError: (error) => showApiErrorToast(error, "Couldn't replace the code."),
    });
  };

  const truck = truckNumber ? `truck ${truckNumber}` : "this truck";

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && replace.isPending) return;
        onOpenChange(next);
      }}
      title={`Replace the code for ${truck}?`}
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            disabled={replace.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="destructive"
            className="h-9 rounded-[10px]"
            disabled={replace.isPending}
          >
            {replace.isPending ? <Spinner className="size-4" aria-hidden /> : null}
            {replace.isPending ? "Replacing…" : "Replace the code"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3">
          <p className="text-sm/5 font-medium text-label-secondary">
            The sticker in the cab stops working right away. Use this if it was lost or
            photographed, or the truck was sold. Print the new card afterwards.
          </p>
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Reason (optional)"
            placeholder="e.g. Sticker photographed at a truck stop"
            disabled={replace.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
