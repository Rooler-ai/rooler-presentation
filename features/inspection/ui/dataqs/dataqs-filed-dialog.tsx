"use client";

import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { DataQsRequestRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { dataqsFiledFormSchema, type DataqsFiledFormValues } from "@/shared/schemas";
import {
  EditDateField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useCompanyTimeZone } from "../../hooks/use-close-out";
import { usePatchDataQsRequestMutation } from "../../hooks/use-dataqs";
import { companyToday } from "../../lib/close-out";
import { filedFormToBody } from "../../lib/dataqs";
import { MatchDialogFooter } from "../matches/match-dialog-footer";

/**
 * "Mark as filed" — staff filed the package in DataQs by hand; the number it
 * gave is required, a blank date is stamped today by the server.
 */
export function DataQsFiledDialog({
  open,
  onOpenChange,
  request,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: DataQsRequestRead;
}) {
  const formId = useId();
  const patch = usePatchDataQsRequestMutation();
  const timeZone = useCompanyTimeZone();
  const form = useForm<DataqsFiledFormValues>({
    resolver: zodResolver(dataqsFiledFormSchema),
    defaultValues: { dataqs_request_number: "", filed_at: "" },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      dataqs_request_number: request.dataqs_request_number ?? "",
      filed_at: request.filed_at?.slice(0, 10) || companyToday(new Date(), timeZone),
    });
  }, [open, request.dataqs_request_number, request.filed_at, timeZone, form]);

  const onSubmit = form.handleSubmit((values) => {
    patch.mutate(
      { requestUuid: request.uuid, body: filedFormToBody(values) },
      {
        onSuccess: () => {
          showSuccessToast("Marked as filed. Record the outcome when DataQs answers.");
          onOpenChange(false);
        },
        onError: (error) => {
          logger.captureException(error, { source: "inspection/dataqs/filed" });
          showApiErrorToast(error, "Couldn't mark the request as filed.");
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!patch.isPending) onOpenChange(next);
      }}
      title="Mark as filed"
      keepOnOutsidePress
      footer={
        <MatchDialogFooter
          formId={formId}
          submitLabel="Mark as filed"
          isPending={patch.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => void onSubmit(event)}
          className="flex flex-col gap-2"
        >
          <p className="text-sm text-label-secondary">
            Enter the request number DataQs showed after you submitted it.
          </p>
          <EditTextField
            control={form.control}
            name="dataqs_request_number"
            label="DataQs request number"
            placeholder="e.g. 2026-1234567"
            required
            disabled={patch.isPending}
          />
          <EditDateField
            control={form.control}
            name="filed_at"
            label="Filed on"
            max={companyToday(new Date(), timeZone)}
            disabled={patch.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
