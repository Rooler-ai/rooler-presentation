"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadDocumentMutation } from "@/entities/document-slots";
import type { BinderDocumentRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { logger } from "@/shared/lib";
import {
  BINDER_UPLOAD_ACCEPT,
  BINDER_UPLOAD_MAX_SIZE,
  binderUploadFormSchema,
  type BinderUploadFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
  UploadDropzone,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconInfoCircle, IconShare01 } from "@/shared/ui/icons";

import {
  binderUploadFormDefaults,
  binderUploadFormToBody,
  isBinderDocumentOnFile,
} from "../../../lib/binder-documents";

const FORM_ID = "binder-document-upload-form";

/**
 * Upload or replace one binder document (the 660px file-upload modal): the
 * file (a PDF or a photo — `BINDER_UPLOAD_ACCEPT`, 50 MB) through the
 * truck's document slots (`POST /trucks/{uuid}/document-slots`, the row's type
 * as `slot_code` — the Documents tab's upload, so the two can't drift), then
 * optional issue and expiry dates: left blank, the server reads them from the
 * file; typed, they're kept as typed (never an expiry before the issue date,
 * `binderUploadFormSchema`). Carrier documents never get here (read-only from
 * a truck). Success → a toast and the modal closes; a refusal is toasted with
 * the server's sentence and the modal stays open.
 */
export function BinderDocumentUploadDialog({
  truckUuid,
  document,
  open,
  onOpenChange,
}: {
  truckUuid: string;
  /** The row being filled — kept by the caller while the modal fades out. */
  document: BinderDocumentRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const upload = useUploadDocumentMutation({ type: "truck", uuid: truckUuid });

  const form = useForm<BinderUploadFormValues>({
    resolver: zodResolver(binderUploadFormSchema) as unknown as Resolver<BinderUploadFormValues>,
    defaultValues: binderUploadFormDefaults(),
  });
  const { reset, setValue, formState } = form;

  const files = useUploadFiles({
    multiple: false,
    accept: BINDER_UPLOAD_ACCEPT,
    maxSize: BINDER_UPLOAD_MAX_SIZE,
    onFilesChange: (picked) => {
      const file = picked[0]?.file;
      setValue("file", file instanceof File ? file : null, {
        shouldValidate: formState.isSubmitted,
      });
    },
  });
  const { clearFiles } = files.actions;

  // Every opening starts blank: no file, no dates.
  const documentType = document?.document_type;
  useEffect(() => {
    if (!open) return;
    reset(binderUploadFormDefaults());
    clearFiles();
    // The row object changes on every refetch; re-seed only when another row opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, documentType]);

  if (!document) return null;

  const onFile = isBinderDocumentOnFile(document);
  const verb = onFile ? "Replace" : "Upload";

  const send = async (values: BinderUploadFormValues) => {
    try {
      const body = binderUploadFormToBody(document.document_type, values);
      await upload.mutateAsync(body);
      showSuccessToast(
        body.expires_on || body.issued_on
          ? `${document.name} uploaded.`
          : `${document.name} uploaded. Reading the dates from the file…`,
      );
      onOpenChange(false);
    } catch (error) {
      logger.captureException(error, { source: "trucks/binder/upload-document" });
      showApiErrorToast(error, `Couldn't upload ${document.name}.`);
    }
  };

  const onSubmit = (values: BinderUploadFormValues) => {
    void send(values);
  };

  const fileError = formState.errors.file?.message;

  return (
    <>
      <FormModal
        open={open}
        onOpenChange={(next) => {
          if (!upload.isPending) onOpenChange(next);
        }}
        title={`${verb} ${document.name}`}
        size="md"
        keepOnOutsidePress
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[10px]"
              onClick={() => onOpenChange(false)}
              disabled={upload.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form={FORM_ID}
              className="h-9 rounded-[10px]"
              disabled={upload.isPending}
            >
              {upload.isPending ? <Spinner className="size-4" /> : null}
              {verb}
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
            {onFile ? (
              <div className="flex items-start gap-2 rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-label-secondary">
                <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>{`On file now: ${document.status_line}. The new file replaces it.`}</p>
              </div>
            ) : null}

            <div className="flex flex-col gap-1">
              <UploadDropzone
                files={files}
                title="Drag and drop the file here, or click to browse"
                caption="PDF or a photo (JPG, PNG, WEBP or HEIC), up to 50 MB"
                captionClassName="leading-5 text-label-tertiary"
                icon={
                  <IconShare01 className="mb-2.5 size-8 text-label-secondary" aria-hidden="true" />
                }
                zoneClassName="h-45 bg-surface-card"
                disabled={upload.isPending}
              />
              {fileError ? (
                <p role="alert" className="text-sm/5 font-medium text-accent-red">
                  {fileError}
                </p>
              ) : null}
            </div>

            <EditFieldRow>
              <EditDateField
                control={form.control}
                name="issue_date"
                label="Issue date"
                disabled={upload.isPending}
              />
              <EditDateField
                control={form.control}
                name="expiry_date"
                label="Expiry date"
                disabled={upload.isPending}
              />
            </EditFieldRow>
            <p className="-mt-1 text-sm/5 font-medium text-label-tertiary">
              Leave the dates blank to read them from the file.
            </p>
          </form>
        </Form>
      </FormModal>
    </>
  );
}
