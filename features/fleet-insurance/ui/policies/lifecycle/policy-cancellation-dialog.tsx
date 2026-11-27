"use client";

import { useEffect, useRef } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { PolicyRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  EditDateField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
  UploadDropzone,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { IconAlertTriangle } from "@/shared/ui/icons";

import {
  useRecordCancellationMutation,
  useUploadCancellationFileMutation,
} from "../../../hooks/use-policy-lifecycle";
import {
  cancellationFormSchema,
  cancellationFormToBody,
  cancellationToForm,
  cancelsAtOnce,
  POLICY_FILE_MAX_BYTES,
  type CancellationFormValues,
} from "./lifecycle-forms";

const FORM_ID = "insurance-policy-cancellation-form";

export interface PolicyCancellationDialogProps {
  policy: PolicyRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Record the insurer's notice of cancellation, or replace the one on record. */
export function PolicyCancellationDialog({
  policy,
  open,
  onOpenChange,
}: PolicyCancellationDialogProps) {
  const record = useRecordCancellationMutation();
  const upload = useUploadCancellationFileMutation();
  // The upload lists the company's folders first, so it needs both rights.
  const canCreateFile = useCan(PERMISSIONS.FILE_CREATE);
  const canReadFile = useCan(PERMISSIONS.FILE_READ);
  const canUpload = canCreateFile && canReadFile;
  // The record can fail after the upload worked; a retry reuses the stored file.
  const uploaded = useRef<{ file: File; uuid: string } | null>(null);
  const form = useForm<CancellationFormValues>({
    resolver: zodResolver(
      cancellationFormSchema(policy.effective_on),
    ) as unknown as Resolver<CancellationFormValues>,
    defaultValues: cancellationToForm(policy),
  });
  const { reset, control } = form;
  const effectiveOn = useWatch({ control, name: "effective_on" });
  const files = useUploadFiles({ multiple: false, maxSize: POLICY_FILE_MAX_BYTES });
  const { clearFiles } = files.actions;
  const replacing = Boolean(policy.cancellation_effective_on);

  useEffect(() => {
    if (!open) return;
    reset(cancellationToForm(policy));
    clearFiles();
    uploaded.current = null;
  }, [open, policy, reset, clearFiles]);

  const send = (values: CancellationFormValues, fileUuid: string | null) => {
    record.mutate(
      { policyUuid: policy.uuid, body: cancellationFormToBody(values, fileUuid) },
      {
        onSuccess: () => {
          showSuccessToast("Notice of cancellation recorded");
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't record the notice."),
      },
    );
  };

  const onSubmit = (values: CancellationFormValues) => {
    const file = files.getValidFiles()[0];
    if (!file) {
      send(values, policy.cancellation_file_uuid ?? null);
      return;
    }
    if (uploaded.current?.file === file) {
      send(values, uploaded.current.uuid);
      return;
    }
    upload.mutate(
      { companyUuid: policy.company?.uuid, file },
      {
        onSuccess: (uuid) => {
          uploaded.current = { file, uuid };
          send(values, uuid);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't upload the file."),
      },
    );
  };

  const atOnce = cancelsAtOnce(effectiveOn);

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={replacing ? "Update the notice of cancellation" : "Record a notice of cancellation"}
      size="md"
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          isPending={record.isPending || upload.isPending}
          submitLabel={atOnce ? "Cancel the policy now" : "Record notice"}
          destructive={atOnce}
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3">
          <EditDateField
            control={control}
            name="effective_on"
            label="The coverage ends on"
            min={policy.effective_on ?? undefined}
            required
          />
          <div
            role={atOnce ? "alert" : "status"}
            className={cn(
              "flex items-start gap-2 rounded-xl border px-3 py-2",
              atOnce ? "border-accent-red/40 bg-accent-red/5" : "border-line bg-surface-secondary",
            )}
          >
            <IconAlertTriangle
              className={cn(
                "mt-0.5 size-4 shrink-0",
                atOnce ? "text-accent-red" : "text-label-secondary",
              )}
              aria-hidden="true"
            />
            <p className="text-sm/5 font-medium text-label">
              {atOnce
                ? "This date is today or in the past, so the policy is cancelled as soon as you save. If it's your only auto liability, every truck and trailer is blocked from dispatch right away."
                : "If this is your only auto liability on that date, every truck and trailer is blocked from dispatch from then on, even with compliance blocks turned off."}
            </p>
          </div>
          <EditTextareaField
            control={control}
            name="reason"
            label="Reason"
            placeholder="Non-payment, underwriting, company request"
          />
          {canUpload ? (
            <UploadDropzone
              files={files}
              title="Notice of cancellation"
              caption="Drag & drop or click to browse, up to 50 MB"
            />
          ) : null}
          {replacing && policy.cancellation_file_uuid ? (
            <p className="text-xs/4 font-medium text-label-tertiary">
              The file already on record stays unless you add a new one.
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
