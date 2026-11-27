"use client";

/**
 * "Request from driver" (backend issue #192, §3), opened from a document's own slot,
 * so the document is given — CDL or medical card — and the form is just an
 * optional note. The Rooler Telegram bot delivers the ask; the file the driver sends
 * becomes that slot's current version. The toast after Send says whether the driver was told
 * (`documentRequestOutcome`).
 */
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import type { DriverRead } from "@/shared/api/generated/models";
import {
  driverDocumentKindLabel,
  requestDriverDocumentFormSchema,
  type DriverDocumentKind,
  type RequestDriverDocumentFormValues,
} from "@/shared/schemas";
import { FormModal, showApiErrorToast, showSuccessToast, showWarningToast } from "@/shared/ui";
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

import { useCreateDriverDocumentRequestMutation } from "../../../hooks/use-driver-document-requests";
import { documentRequestOutcome } from "../../../lib/document-request-outcome";

const FORM_ID = "request-driver-document-form";

export function RequestDriverDocumentDialog({
  driver,
  open,
  onOpenChange,
  kind,
}: {
  driver: DriverRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The slot's document — the button lives in the CDL / medical card slot. */
  kind: DriverDocumentKind;
}) {
  const mutation = useCreateDriverDocumentRequestMutation(driver.uuid);
  const form = useForm<RequestDriverDocumentFormValues>({
    resolver: zodResolver(
      requestDriverDocumentFormSchema,
    ) as unknown as Resolver<RequestDriverDocumentFormValues>,
    defaultValues: { note: "" },
  });

  const driverName = driver.full_name?.trim() || "the driver";

  const onSubmit = async (values: RequestDriverDocumentFormValues) => {
    try {
      const { request, alreadyOpen } = await mutation.mutateAsync({
        doc_kind: kind,
        note: values.note || null,
      });
      const outcome = documentRequestOutcome({
        docLabel: request.doc_label,
        driverName,
        alreadyOpen,
        driverBotLinked: request.driver_bot_linked,
      });
      (outcome.tone === "warning" ? showWarningToast : showSuccessToast)(outcome.message);
      form.reset();
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Could not request the document");
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={`Request ${driverDocumentKindLabel(kind)} from driver`}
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
            {mutation.isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Sending…
              </>
            ) : (
              "Send request"
            )}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Note for the driver (optional)</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    value={field.value ?? ""}
                    placeholder="Front and back please"
                    className="min-h-20 resize-none"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="text-sm/5 text-label-tertiary">
            {driverName} will get a Telegram message from the Rooler bot asking for their{" "}
            {driverDocumentKindLabel(kind)}. The photo or PDF they reply with is saved to this
            document automatically — nothing to upload by hand. The driver needs the Rooler bot
            connected in Telegram.
          </p>
        </form>
      </Form>
    </FormModal>
  );
}
