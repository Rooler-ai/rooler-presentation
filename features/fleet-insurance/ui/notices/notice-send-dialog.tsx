"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { AppFleetInsuranceSchemasNoticesNoticeRead as NoticeRead } from "@/shared/api/generated/models";
import { httpStatusOf } from "@/shared/lib";
import {
  insuranceNoticeSendFormSchema,
  type InsuranceNoticeSendFormValues,
} from "@/shared/schemas";
import {
  EditTextareaField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconSend01 } from "@/shared/ui/icons";

import { useSendNoticeMutation } from "../../hooks/use-notices";
import { NOTICE_NO_CONTACT_MESSAGE, parseRecipients, unitDisplay } from "../../lib/notices";

const FORM_ID = "insurance-notice-send-form";
const DEFAULTS: InsuranceNoticeSendFormValues = { to: "", note: "" };

/**
 * "Send to the insurer" for a draft: emailed to the coverage's notice contact
 * (else its claims email), with the paired remove notice and the ACORD CSV.
 * Extra recipients replace that contact for this send. 422 = nobody to send
 * to → shown under the recipients, the modal stays open; 409 (no longer a
 * draft) and 502 (the email failed, it stays a draft) are toasted.
 */
export function NoticeSendDialog({
  notice,
  open,
  onOpenChange,
}: {
  notice: NoticeRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const send = useSendNoticeMutation();
  const form = useForm<InsuranceNoticeSendFormValues>({
    resolver: zodResolver(
      insuranceNoticeSendFormSchema,
    ) as unknown as Resolver<InsuranceNoticeSendFormValues>,
    defaultValues: DEFAULTS,
  });
  const { reset } = form;

  useEffect(() => {
    if (open) reset(DEFAULTS);
  }, [open, reset]);

  const onSubmit = async (values: InsuranceNoticeSendFormValues) => {
    const to = parseRecipients(values.to);
    try {
      const sent = await send.mutateAsync({
        noticeUuid: notice.uuid,
        body: { to: to.length ? to : null, note: values.note || null },
      });
      const recipients = sent.sent_to?.length ? sent.sent_to.join(", ") : "the insurer";
      showSuccessToast(`Notice sent to ${recipients}.`);
      onOpenChange(false);
    } catch (error) {
      if (httpStatusOf(error) === 422) {
        form.setError("to", { message: NOTICE_NO_CONTACT_MESSAGE });
        return;
      }
      showApiErrorToast(
        error,
        httpStatusOf(error) === 502
          ? "The email couldn't be sent. The notice is still a draft — try again."
          : "Couldn't send the notice.",
      );
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!send.isPending) onOpenChange(next);
      }}
      title="Send to the insurer"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={send.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={send.isPending}
          >
            {send.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <IconSend01 className="size-4" aria-hidden="true" />
            )}
            Send
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
          noValidate
        >
          <p className="text-sm/5 text-label-secondary">
            {unitDisplay(notice.unit)} goes to {notice.coverage.insurer} with the ACORD row attached
            {notice.paired_notice_uuid ? " and its paired notice in the same email" : ""}. Leave the
            recipients blank to use the coverage&apos;s notice contact.
          </p>
          <EditTextField
            control={form.control}
            name="to"
            label="Recipients"
            placeholder="agent@insurer.com, underwriting@insurer.com"
            disabled={send.isPending}
          />
          <EditTextareaField
            control={form.control}
            name="note"
            label="Note"
            placeholder="Added to the email (optional)"
            disabled={send.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
