"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type {
  AppFleetInsuranceSchemasNoticesNoticeRead as NoticeRead,
  NoticeToldInHow,
} from "@/shared/api/generated/models";
import { toIsoDate } from "@/shared/lib/format";
import {
  insuranceNoticeToldFormSchema,
  type InsuranceNoticeToldFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  EditTextareaField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useToldInsurerMutation } from "../../hooks/use-notices";
import { TOLD_HOW_OPTIONS } from "../../lib/notices";

const FORM_ID = "insurance-notice-told-form";

const defaults = (): InsuranceNoticeToldFormValues => {
  const today = toIsoDate(new Date());
  return { how: "", told_on: today, max_date: today, note: "" };
};

/**
 * "I told the insurer" — for a notice given outside Rooler (a call, the
 * insurer's portal, your own email). It moves the notice to "Waiting for the
 * insurer" only: the unit counts as on (or off) the policy once a vehicle
 * schedule is uploaded or the agent answers the approve link.
 */
export function NoticeToldDialog({
  notice,
  open,
  onOpenChange,
}: {
  notice: NoticeRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const told = useToldInsurerMutation();
  const form = useForm<InsuranceNoticeToldFormValues>({
    resolver: zodResolver(
      insuranceNoticeToldFormSchema,
    ) as unknown as Resolver<InsuranceNoticeToldFormValues>,
    defaultValues: defaults(),
  });
  const { reset } = form;
  const maxDate = form.watch("max_date");

  useEffect(() => {
    if (open) reset(defaults());
  }, [open, reset]);

  const onSubmit = async (values: InsuranceNoticeToldFormValues) => {
    try {
      await told.mutateAsync({
        noticeUuid: notice.uuid,
        body: {
          how: values.how as NoticeToldInHow,
          told_on: values.told_on || null,
          note: values.note || null,
        },
      });
      showSuccessToast(
        "Recorded. The notice is waiting for the insurer — an uploaded schedule or the agent's answer confirms it.",
      );
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Couldn't record that you told the insurer.");
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!told.isPending) onOpenChange(next);
      }}
      title="I told the insurer"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={told.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={told.isPending}
          >
            {told.isPending ? <Spinner className="size-4" /> : null}
            Save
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
            This marks the notice as waiting for {notice.coverage.insurer}. It isn&apos;t confirmed
            until a vehicle schedule or endorsement is uploaded, or the agent answers the approve
            link.
          </p>
          <EditFieldRow>
            <EditSelectField
              control={form.control}
              name="how"
              label="How"
              options={TOLD_HOW_OPTIONS}
              required
              disabled={told.isPending}
            />
            <EditDateField
              control={form.control}
              name="told_on"
              label="When"
              max={maxDate}
              required
              disabled={told.isPending}
            />
          </EditFieldRow>
          <EditTextareaField
            control={form.control}
            name="note"
            label="Note"
            placeholder="Who you spoke to, a reference number (optional)"
            disabled={told.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
