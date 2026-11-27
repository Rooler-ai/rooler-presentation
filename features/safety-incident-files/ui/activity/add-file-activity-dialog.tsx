"use client";

import { useEffect, useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { useForm } from "react-hook-form";

import { todayIso } from "@/entities/safety/lib/dates";
import type { IncidentFileRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { getApiErrorMessage } from "@/shared/lib/errors";
import {
  EditDateField,
  EditSelectField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
  UploadDropzone,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  useAddIncidentFileActivity,
  useUploadActivityFiles,
} from "../../hooks/use-incident-file-activity";
import {
  FILE_ACTIVITY_KINDS,
  fileActivityBody,
  fileActivityErrorField,
  fileActivityOnOptions,
  fileActivitySchema,
  fileActivityUploadOwner,
  fileActivityWithOptions,
  ON_WHOLE_FILE,
  type FileActivityKind,
  type FileActivityValues,
} from "../../lib/file-activity";
import { FormError } from "../parts";

export interface AddFileActivityDialogProps {
  file: IncidentFileRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The file's "Add activity" — the claim page's composer (Category: Log call,
 * Log email, Add note, Upload document, Schedule follow-up; With; the date;
 * the file; the text) plus "On": the whole file or one of its claims
 * (`claim_uuid`). A document is uploaded to the file manager first — into the
 * claim's documents, or the crash's for the whole file — then sent as
 * `file_uuids`. A 422 lands on its field, else under the form. The host
 * remounts it (a new `key`) per open, so each starts empty.
 */
export function AddFileActivityDialog({ file, open, onOpenChange }: AddFileActivityDialogProps) {
  const formId = useId();
  const [error, setError] = useState<string | null>(null);
  const wholeFileUploads = Boolean(file.crash?.uuid);
  const onOptions = fileActivityOnOptions(file.matters);
  const withOptions = fileActivityWithOptions(file.parties);
  // A document needs somewhere to be filed: the crash, or a claim.
  const kindOptions = (Object.keys(FILE_ACTIVITY_KINDS) as FileActivityKind[])
    .filter((kind) => kind !== "document" || wholeFileUploads || onOptions.length > 1)
    .map((value) => ({ value, label: FILE_ACTIVITY_KINDS[value].label }));

  const form = useForm<FileActivityValues>({
    resolver: zodResolver(fileActivitySchema),
    defaultValues: {
      kind: "",
      on: ON_WHOLE_FILE,
      with_party_uuid: "",
      body: "",
      follow_up_on: "",
      has_file: false,
      whole_file_uploads: wholeFileUploads,
    },
  });
  const files = useUploadFiles({
    multiple: false,
    onFilesChange: (picked) =>
      form.setValue("has_file", picked.length > 0, {
        shouldValidate: form.formState.isSubmitted,
      }),
  });
  const { upload, isUploading } = useUploadActivityFiles();
  const add = useAddIncidentFileActivity(file.uuid);
  const kind = form.watch("kind");
  const pending = add.isPending || isUploading;

  // A follow-up starts on today, as the claim's composer does.
  useEffect(() => {
    if (kind === "follow_up" && !form.getValues("follow_up_on"))
      form.setValue("follow_up_on", todayIso());
  }, [kind, form]);

  const showError = (e: unknown) => {
    if (!isAxiosError(e) || e.response?.status !== 422) {
      showApiErrorToast(e, "Couldn't add the activity");
      return;
    }
    const message = getApiErrorMessage(e, "Check the form and try again.");
    const field = fileActivityErrorField(message);
    if (field) form.setError(field, { type: "server", message }, { shouldFocus: true });
    else setError(message);
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    setError(null);
    void form.handleSubmit(async (values) => {
      if (values.kind === "") return;
      const type = values.kind;
      let uuids: string[] = [];
      if (type === "document") {
        const owner = fileActivityUploadOwner(values.on, file);
        if (!owner) return;
        const uploaded = await upload(owner, files.getValidFiles());
        if (uploaded === null) return;
        uuids = uploaded;
      }
      add.mutate(fileActivityBody({ ...values, kind: type }, uuids), {
        onSuccess: () => {
          showSuccessToast(FILE_ACTIVITY_KINDS[type].toast);
          onOpenChange(false);
        },
        onError: showError,
      });
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Add activity"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Add activity"
          pendingLabel="Adding…"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <EditSelectField
            control={form.control}
            name="kind"
            label="Category"
            options={kindOptions}
            required
          />
          {onOptions.length > 1 ? (
            <EditSelectField control={form.control} name="on" label="On" options={onOptions} />
          ) : (
            <FormError>{form.formState.errors.on?.message}</FormError>
          )}
          {kind === "call" || kind === "email" ? (
            withOptions.length > 0 ? (
              <EditSelectField
                control={form.control}
                name="with_party_uuid"
                label="With"
                options={withOptions}
              />
            ) : (
              <div className="flex flex-col gap-1">
                <span className="text-sm/5 font-medium text-label-secondary">With</span>
                <p className="text-sm/5 text-label-tertiary">
                  Add a stakeholder to the file first.
                </p>
              </div>
            )
          ) : null}
          {kind === "follow_up" ? (
            <EditDateField
              control={form.control}
              name="follow_up_on"
              label="Date"
              min={todayIso()}
              required
            />
          ) : null}
          {kind === "document" ? <UploadDropzone files={files} /> : null}
          {kind ? (
            <EditTextareaField
              control={form.control}
              name="body"
              label={FILE_ACTIVITY_KINDS[kind].textLabel}
            />
          ) : null}
          <FormError>{form.formState.errors.has_file?.message ?? error}</FormError>
        </form>
      </Form>
    </FormModal>
  );
}
