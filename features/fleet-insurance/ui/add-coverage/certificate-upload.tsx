"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadFiles } from "@/shared/hooks";
import {
  insuranceCertificateUploadFormSchema,
  type InsuranceCertificateUploadFormValues,
} from "@/shared/schemas";
import { showApiErrorToast, UploadDropzone } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconUploadCloud01 } from "@/shared/ui/icons";

import { useUploadCertificateMutation } from "../../hooks/use-certificate";
import { CERTIFICATE_ACCEPT } from "../../model/certificate";
import { INSURANCE_DOCUMENT_MAX_BYTES } from "../../model/types";

const FORM_ID = "insurance-certificate-upload-form";

/**
 * Step 1 of "Upload COI": pick the ACORD 25 (PDF or photo, 20 MB) and upload
 * it. The backend answers 202 `reading`; the caller keeps the document uuid
 * in the URL and shows "Reading the certificate…" from there.
 */
export function CertificateUpload({
  canManage,
  onUploaded,
}: {
  canManage: boolean;
  onUploaded: (documentUuid: string) => void;
}) {
  const upload = useUploadCertificateMutation();
  const form = useForm<InsuranceCertificateUploadFormValues>({
    resolver: zodResolver(
      insuranceCertificateUploadFormSchema,
    ) as unknown as Resolver<InsuranceCertificateUploadFormValues>,
    defaultValues: { file: null },
  });
  const { setValue, formState } = form;

  const files = useUploadFiles({
    multiple: false,
    accept: CERTIFICATE_ACCEPT,
    maxSize: INSURANCE_DOCUMENT_MAX_BYTES,
    onFilesChange: (picked) => {
      const file = picked[0]?.file;
      setValue("file", file instanceof File ? file : null, {
        shouldValidate: formState.isSubmitted,
      });
    },
  });

  const onSubmit = (values: InsuranceCertificateUploadFormValues) => {
    if (!values.file) return;
    upload.mutate(values.file, {
      onSuccess: (doc) => onUploaded(doc.uuid),
      onError: (error) => showApiErrorToast(error, "Couldn't upload the certificate."),
    });
  };

  const disabled = !canManage || upload.isPending;
  const fileError = formState.errors.file?.message;

  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex w-full flex-col gap-3"
        noValidate
      >
        <p className="text-sm/5 font-medium text-label-secondary">
          Upload the certificate of insurance (ACORD 25) your agent sends — Rooler reads every
          coverage on it.
        </p>
        <div className="flex flex-col gap-1">
          <UploadDropzone
            files={files}
            title="Drag and drop the certificate here, or click to browse"
            caption="PDF or a photo · up to 20 MB"
            captionClassName="leading-5 text-label-tertiary"
            icon={
              <IconUploadCloud01 className="mb-2 size-8 text-label-secondary" aria-hidden="true" />
            }
            disabled={disabled}
          />
          {fileError ? (
            <p role="alert" className="text-sm/5 font-medium text-accent-red">
              {fileError}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm/5 font-medium text-label-tertiary">
            {canManage
              ? "Reading takes a minute or two. You review every line before anything is saved."
              : "Adding coverages needs the insurance manage permission."}
          </p>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 shrink-0 rounded-[10px]"
            disabled={disabled}
          >
            {upload.isPending ? <Spinner className="size-4" /> : null}
            {upload.isPending ? "Uploading…" : "Upload and read"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
