"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { AppFleetInsuranceSchemasNoticesNoticeRead as NoticeRead } from "@/shared/api/generated/models";
import {
  insuranceNoticeCancelFormSchema,
  type InsuranceNoticeCancelFormValues,
} from "@/shared/schemas";
import { EditTextareaField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useCancelNoticeMutation } from "../../hooks/use-notices";
import { noticeActionLabel, unitDisplay } from "../../lib/notices";

const FORM_ID = "insurance-notice-cancel-form";
const DEFAULTS: InsuranceNoticeCancelFormValues = { reason: "" };

/** Cancel a notice (before the insurer confirmed it; 409 after). Its compliance item closes. */
export function NoticeCancelDialog({
  notice,
  open,
  onOpenChange,
}: {
  notice: NoticeRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const cancel = useCancelNoticeMutation();
  const form = useForm<InsuranceNoticeCancelFormValues>({
    resolver: zodResolver(
      insuranceNoticeCancelFormSchema,
    ) as unknown as Resolver<InsuranceNoticeCancelFormValues>,
    defaultValues: DEFAULTS,
  });
  const { reset } = form;

  useEffect(() => {
    if (open) reset(DEFAULTS);
  }, [open, reset]);

  const onSubmit = async (values: InsuranceNoticeCancelFormValues) => {
    try {
      await cancel.mutateAsync({
        noticeUuid: notice.uuid,
        body: { reason: values.reason || null },
      });
      showSuccessToast("Notice cancelled.");
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Couldn't cancel the notice.");
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!cancel.isPending) onOpenChange(next);
      }}
      title="Cancel the notice?"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={cancel.isPending}
          >
            Keep it
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="destructive"
            className="h-9 rounded-[10px]"
            disabled={cancel.isPending}
          >
            {cancel.isPending ? <Spinner className="size-4" /> : null}
            Cancel notice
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
            &ldquo;{noticeActionLabel(notice.action)}&rdquo; for {unitDisplay(notice.unit)} on{" "}
            {notice.coverage.insurer} won&apos;t be sent or tracked any more, and its compliance
            item closes.
          </p>
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Reason"
            placeholder="Why it no longer applies (optional)"
            disabled={cancel.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
