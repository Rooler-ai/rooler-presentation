"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { InsurancePolicyRead, ReportRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { parseReportRecipients } from "@/shared/schemas";
import { EditTextareaField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconSend01 } from "@/shared/ui/icons";

import { useReportPolicyQuery, useSendInsuranceReportMutation } from "../../hooks/use-reports";
import {
  reportDefaultRecipient,
  reportPeriodLabel,
  reportPolicyLabel,
  reportSendBody,
} from "../../lib/reports";
import { reportSendFormSchema, type ReportSendFormValues } from "../../lib/reports-form";
import { FormCheckboxField } from "../form-checkbox-field";

const FORM_ID = "insurance-report-send-form";

/**
 * "Send report": emails the CSV and the PDF, and the driver schedule when
 * asked for and allowed. Recipients are optional — blank goes to the policy's
 * report recipient, else the notice contact, else the claims email. 422 (no
 * contact, no claims email and no address given) and 502 (the email couldn't
 * go out) are toasted with the server's sentence and the modal stays open.
 */
export function SendReportDialog({
  report,
  coverage,
  open,
  onOpenChange,
}: {
  /** Kept by the caller while the modal fades out. */
  report: ReportRead | null;
  /** The coverage row, for who a blank "To" goes to (undefined while loading). */
  coverage: InsurancePolicyRead | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const send = useSendInsuranceReportMutation();
  const canSendDrivers = useCan(PERMISSIONS.INSURANCE_REPORT_DRIVERS);
  const policyQuery = useReportPolicyQuery(open ? (report?.policy?.uuid ?? null) : null);
  const policy = policyQuery.data;
  const form = useForm<ReportSendFormValues>({
    resolver: zodResolver(reportSendFormSchema) as unknown as Resolver<ReportSendFormValues>,
    defaultValues: { to: "", include_drivers: false },
  });
  const { reset, setValue } = form;

  const reportUuid = report?.uuid;
  const policyIncludesDrivers = policy?.report_include_drivers ?? false;
  useEffect(() => {
    if (open) reset({ to: "", include_drivers: false });
  }, [open, reportUuid, reset]);
  // The tick follows the policy once it has loaded, without clearing a typed recipient.
  useEffect(() => {
    if (open) setValue("include_drivers", policyIncludesDrivers);
  }, [open, reportUuid, policyIncludesDrivers, setValue]);

  if (!report) return null;

  const policyLoading = policyQuery.isLoading && Boolean(report.policy);
  const defaultRecipient = reportDefaultRecipient(policy, coverage);
  const knowsRecipient = Boolean(policy || coverage);
  const hasDriverSchedule = report.drivers_on_schedule != null;
  const showDrivers = hasDriverSchedule && canSendDrivers;

  const onSubmit = (values: ReportSendFormValues) => {
    const to = parseReportRecipients(values.to);
    send.mutate(
      {
        reportUuid: report.uuid,
        body: reportSendBody({
          to,
          includeDrivers: values.include_drivers,
          canSendDrivers: showDrivers,
        }),
      },
      {
        onSuccess: (sent) => {
          const sentTo = sent.sent_to ?? to;
          showSuccessToast(
            sentTo.length > 0 ? `Report sent to ${sentTo.join(", ")}.` : "Report sent.",
          );
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't send the report."),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!send.isPending) onOpenChange(next);
      }}
      title="Send usage report"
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
            disabled={send.isPending || policyLoading}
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
          className="flex flex-col gap-3"
          noValidate
        >
          <div className="flex flex-col gap-0.5 text-sm/5">
            <span className="font-medium text-label">{reportPolicyLabel(report)}</span>
            <span className="text-label-secondary">
              {reportPeriodLabel(report.period_start, report.period_end)} — the CSV and the PDF are
              attached.
            </span>
          </div>
          <EditTextareaField
            control={form.control}
            name="to"
            label="To"
            placeholder="Email addresses, separated by commas"
            className="h-24"
            disabled={send.isPending}
          />
          <p className="text-sm/5 text-label-secondary">
            {defaultRecipient
              ? `Leave it blank to send to ${defaultRecipient}.`
              : knowsRecipient
                ? "This policy has no report recipient, notice contact or claims email — add at least one address."
                : "Leave it blank to send to the policy's report recipient, notice contact or claims email."}
          </p>
          {showDrivers ? (
            <FormCheckboxField
              control={form.control}
              name="include_drivers"
              label={`Attach the driver schedule (${report.drivers_on_schedule} ${
                report.drivers_on_schedule === 1 ? "driver" : "drivers"
              })`}
              hint="It has license numbers and dates of birth. Sending it is logged with who sent it, when and to which addresses."
              disabled={send.isPending || policyLoading}
            />
          ) : null}
          {report.sent_at ? (
            <p className="text-sm/5 text-label-tertiary">
              {`Already sent ${formatDateTime(report.sent_at)}${
                report.sent_to?.length ? ` to ${report.sent_to.join(", ")}` : ""
              }.`}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
