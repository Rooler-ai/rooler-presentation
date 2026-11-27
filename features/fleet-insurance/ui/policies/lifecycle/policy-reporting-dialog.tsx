"use client";

import { useEffect } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { PolicyRead } from "@/shared/api/generated/models";
import {
  EditFieldRow,
  EditSelectField,
  EditSwitchField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useSetPolicyReportingMutation } from "../../../hooks/use-policy-lifecycle";
import { MONTH_LABELS } from "../../../lib/coverages";
import { FormCheckboxField } from "../../form-checkbox-field";
import {
  NO_AUDIT_MONTH,
  reportingFormSchema,
  reportingFormToBody,
  reportingToForm,
  type ReportingFormValues,
} from "./lifecycle-forms";

const FORM_ID = "insurance-policy-reporting-form";

const FREQUENCY_OPTIONS = [
  { value: "none", label: "No usage reports" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
];

const BASIS_OPTIONS = [
  { value: "units", label: "Units" },
  { value: "miles", label: "Miles" },
  { value: "both", label: "Units and miles" },
];

const AUDIT_OPTIONS = [
  { value: NO_AUDIT_MONTH, label: "Not set" },
  ...MONTH_LABELS.map((label, index) => ({ value: String(index + 1), label })),
];

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

export interface PolicyReportingDialogProps {
  policy: PolicyRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** What's reported to the insurer for this policy, how often and where it goes. */
export function PolicyReportingDialog({ policy, open, onOpenChange }: PolicyReportingDialogProps) {
  const save = useSetPolicyReportingMutation();
  const hasCoverages = (policy.coverages?.length ?? 0) > 0;
  const form = useForm<ReportingFormValues>({
    resolver: zodResolver(
      reportingFormSchema(hasCoverages),
    ) as unknown as Resolver<ReportingFormValues>,
    defaultValues: reportingToForm(policy),
  });
  const { reset, control } = form;
  const frequency = useWatch({ control, name: "report_frequency" });

  useEffect(() => {
    if (open) reset(reportingToForm(policy));
  }, [open, policy, reset]);

  const onSubmit = (values: ReportingFormValues) => {
    save.mutate(
      { policyUuid: policy.uuid, body: reportingFormToBody(values) },
      {
        onSuccess: () => {
          showSuccessToast("Reporting saved");
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't save the reporting setup."),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Reporting"
      size="md"
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          isPending={save.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3">
          <EditSelectField
            control={control}
            name="report_frequency"
            label="How often"
            options={FREQUENCY_OPTIONS}
            required
          />
          {frequency !== "none" ? (
            <>
              <EditFieldRow>
                <EditSelectField
                  control={control}
                  name="report_basis"
                  label="What's reported"
                  options={BASIS_OPTIONS}
                  required
                />
                <EditTextField
                  control={control}
                  name="report_due_day"
                  label="Due day of the next month"
                  inputMode="numeric"
                  sanitize={digitsOnly}
                  required
                />
              </EditFieldRow>
              <div className="flex flex-col gap-1">
                <EditTextField
                  control={control}
                  name="report_recipient_email"
                  label="Send reports to"
                  placeholder="reports@agent.com"
                />
                <p className="text-xs/4 font-medium text-label-tertiary">
                  Leave empty to use the policy&apos;s notice contact, or the coverage&apos;s claims
                  email if there is no contact.
                </p>
              </div>
              <EditSelectField
                control={control}
                name="audit_month"
                label="Audit month"
                options={AUDIT_OPTIONS}
              />
              <FormCheckboxField
                control={control}
                name="report_include_drivers"
                label="Include the driver list"
              />
              <FormCheckboxField
                control={control}
                name="report_include_trailers"
                label="Include the trailer list"
              />
            </>
          ) : null}
          <EditSwitchField
            control={control}
            name="send_automatically"
            label="Send unit notices automatically"
            description="Tells the insurer about added and removed units without a person sending each notice."
          />
        </form>
      </Form>
    </FormModal>
  );
}
