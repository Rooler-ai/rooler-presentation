"use client";

import { useEffect, useRef } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { ReportRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  EditFieldRow,
  EditSelectField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
  UploadDropzone,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconUploadCloud01 } from "@/shared/ui/icons";

import {
  useRecordReportBilledMutation,
  useUploadBillingFileMutation,
} from "../../hooks/use-reports";
import { reportPeriodLabel, reportPolicyLabel } from "../../lib/reports";
import {
  REPORT_FILE_ACCEPT,
  REPORT_FILE_MAX_BYTES,
  reportBilledBody,
  reportBilledFormDefaults,
  reportBilledFormSchema,
  type ReportBilledFormValues,
} from "../../lib/reports-form";

const FORM_ID = "insurance-report-billed-form";

const KIND_OPTIONS = [
  { value: "invoice", label: "Invoice" },
  { value: "endorsement", label: "Endorsement" },
];

const numberChars = (raw: string) => raw.replace(/[^\d.,]/g, "");
const amountChars = (raw: string) => raw.replace(/[^\d.,-]/g, "");

/**
 * "Add endorsement or invoice": the document the insurer sent back with the
 * numbers printed on it. A person types the numbers; the differences against
 * the report are worked out on the server.
 */
export function ReportBilledDialog({
  report,
  open,
  onOpenChange,
}: {
  /** Kept by the caller while the modal fades out. */
  report: ReportRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const record = useRecordReportBilledMutation();
  const upload = useUploadBillingFileMutation();
  // The upload lists the company's folders first, so it needs both rights.
  const canCreateFile = useCan(PERMISSIONS.FILE_CREATE);
  const canReadFile = useCan(PERMISSIONS.FILE_READ);
  const canUpload = canCreateFile && canReadFile;
  // The record can fail after the upload worked; a retry reuses the stored file.
  const uploaded = useRef<{ file: File; uuid: string } | null>(null);
  const form = useForm<ReportBilledFormValues>({
    resolver: zodResolver(reportBilledFormSchema) as unknown as Resolver<ReportBilledFormValues>,
    defaultValues: reportBilledFormDefaults(),
  });
  const { reset, setValue, formState, control } = form;

  const files = useUploadFiles({
    multiple: false,
    accept: REPORT_FILE_ACCEPT,
    maxSize: REPORT_FILE_MAX_BYTES,
    onFilesChange: (picked) => {
      const file = picked[0]?.file;
      setValue("file", file instanceof File ? file : null, {
        shouldValidate: formState.isSubmitted,
      });
    },
  });
  const { clearFiles } = files.actions;

  const reportUuid = report?.uuid;
  useEffect(() => {
    if (!open) return;
    reset(reportBilledFormDefaults());
    clearFiles();
    uploaded.current = null;
    // `clearFiles` changes identity with the picked files; re-seed only on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reportUuid, reset]);

  if (!report) return null;

  const isPending = record.isPending || upload.isPending;

  const send = (values: ReportBilledFormValues, fileUuid: string | null) => {
    record.mutate(
      { reportUuid: report.uuid, body: { ...reportBilledBody(values), file_uuid: fileUuid } },
      {
        onSuccess: () => {
          showSuccessToast("Saved what the insurer billed.");
          onOpenChange(false);
        },
        // 409: the report isn't sent yet, or it's already reconciled.
        onError: (error) => showApiErrorToast(error, "Couldn't save what the insurer billed."),
      },
    );
  };

  const onSubmit = (values: ReportBilledFormValues) => {
    const { file } = values;
    if (!file) {
      send(values, null);
      return;
    }
    if (uploaded.current?.file === file) {
      send(values, uploaded.current.uuid);
      return;
    }
    upload.mutate(
      { report, file },
      {
        onSuccess: (uuid) => {
          uploaded.current = { file, uuid };
          send(values, uuid);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't upload the document."),
      },
    );
  };

  const fileError = formState.errors.file?.message;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next);
      }}
      title="Add endorsement or invoice"
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} className="h-9 rounded-[10px]" disabled={isPending}>
            {isPending ? <Spinner className="size-4" /> : null}
            Save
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
            name="kind"
            label="Document"
            options={KIND_OPTIONS}
            required
            disabled={isPending}
          />
          <div className="flex flex-col gap-1">
            {canUpload ? (
              <UploadDropzone
                files={files}
                title="Drag and drop the document here, or click to browse"
                caption="PDF, photo, Excel or Word · up to 50 MB"
                captionClassName="leading-5 text-label-tertiary"
                icon={
                  <IconUploadCloud01
                    className="mb-2 size-8 text-label-secondary"
                    aria-hidden="true"
                  />
                }
                disabled={isPending}
              />
            ) : null}
            {fileError ? (
              <p role="alert" className="text-sm/5 font-medium text-accent-red">
                {fileError}
              </p>
            ) : null}
          </div>
          <EditFieldRow>
            <EditTextField
              control={control}
              name="billed_units"
              label="Units billed"
              inputMode="numeric"
              sanitize={numberChars}
              disabled={isPending}
            />
            <EditTextField
              control={control}
              name="billed_miles"
              label="Miles billed"
              inputMode="decimal"
              sanitize={numberChars}
              disabled={isPending}
            />
          </EditFieldRow>
          <EditTextField
            control={control}
            name="billed_amount"
            label="Invoice amount ($)"
            inputMode="decimal"
            sanitize={amountChars}
            disabled={isPending}
          />
          <p className="text-sm/5 text-label-secondary">
            Enter the numbers as printed on the document. A number left blank stays as it was.
            Entering an invoice amount marks the report as invoiced.
          </p>
        </form>
      </Form>
    </FormModal>
  );
}
