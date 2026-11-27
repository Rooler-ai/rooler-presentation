"use client";

import { useEffect } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { ReportRead } from "@/shared/api/generated/models";
import {
  EditSelectField,
  EditTextareaField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useReconcileReportMutation } from "../../hooks/use-reports";
import { reportPeriodLabel, reportPolicyLabel } from "../../lib/reports";
import {
  reportReconcileBody,
  reportReconcileFormSchema,
  type ReportReconcileFormValues,
} from "../../lib/reports-form";

const FORM_ID = "insurance-report-reconcile-form";

const OUTCOME_OPTIONS = [
  { value: "accepted", label: "Accept the bill" },
  { value: "task", label: "Ask the agent to fix the bill" },
];

const OUTCOME_HINT: Record<ReportReconcileFormValues["outcome"], string> = {
  accepted: "The billed numbers stand and this report is closed.",
  task: "This opens a task, assigned to you, to ask the agent to fix the bill. The report is closed here.",
};

const DEFAULTS: ReportReconcileFormValues = { outcome: "accepted", note: "" };

/** "Reconcile": decide what happens to the difference between the report and the bill. */
export function ReportReconcileDialog({
  report,
  open,
  onOpenChange,
}: {
  /** Kept by the caller while the modal fades out. */
  report: ReportRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const reconcile = useReconcileReportMutation();
  const form = useForm<ReportReconcileFormValues>({
    resolver: zodResolver(
      reportReconcileFormSchema,
    ) as unknown as Resolver<ReportReconcileFormValues>,
    defaultValues: DEFAULTS,
  });
  const { reset, control } = form;
  const outcome = useWatch({ control, name: "outcome" });

  const reportUuid = report?.uuid;
  useEffect(() => {
    if (open) reset(DEFAULTS);
  }, [open, reportUuid, reset]);

  if (!report) return null;

  const onSubmit = (values: ReportReconcileFormValues) => {
    reconcile.mutate(
      { reportUuid: report.uuid, body: reportReconcileBody(values) },
      {
        onSuccess: () => {
          showSuccessToast(
            values.outcome === "task"
              ? "Report reconciled. A task to ask the agent is assigned to you."
              : "Report reconciled.",
          );
          onOpenChange(false);
        },
        // 409: nothing billed yet.
        onError: (error) => showApiErrorToast(error, "Couldn't reconcile the report."),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!reconcile.isPending) onOpenChange(next);
      }}
      title="Reconcile report"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={reconcile.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={reconcile.isPending}
          >
            {reconcile.isPending ? <Spinner className="size-4" /> : null}
            Reconcile
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3"
          noValidate
        >
          <p className="text-sm/5 text-label-secondary">
            {reportPolicyLabel(report)} ·{" "}
            {reportPeriodLabel(report.period_start, report.period_end)}
          </p>
          <EditSelectField
            control={control}
            name="outcome"
            label="Decision"
            options={OUTCOME_OPTIONS}
            required
            disabled={reconcile.isPending}
          />
          <p className="text-sm/5 text-label-secondary">{OUTCOME_HINT[outcome]}</p>
          <EditTextareaField
            control={control}
            name="note"
            label="Note"
            className="h-24"
            disabled={reconcile.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
