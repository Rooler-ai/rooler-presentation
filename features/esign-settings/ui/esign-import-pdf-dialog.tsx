"use client";

import { useEffect, useState } from "react";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadFiles } from "@/shared/hooks";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  EditFieldRow,
  EditTextField,
  FormModal,
  FormModalFooter,
  UploadDropzone,
  useScopedRouter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { IconShare01 } from "@/shared/ui/icons";

import { useImportEsignFormMutation } from "../hooks/use-esign-settings";
import {
  ESIGN_IMPORT_ACCEPT,
  ESIGN_IMPORT_DOCUMENT_DEFAULTS,
  ESIGN_IMPORT_MAX_SIZE,
  esignDocumentEditorHref,
  esignImportDocumentSchema,
  importDocumentToBody,
  nameFromFileName,
  type EsignImportDocumentValues,
} from "../model/document-forms";
import { EsignServerError } from "./esign-server-error";

const FORM_ID = "esign-import-pdf-form";

/**
 * "Import a PDF" (the 660px file-upload modal): one PDF up to 15 MB, its name
 * (started from the file name) and an optional rule → `POST /esign/forms/import`,
 * then the editor opens on it to place the fields. A refusal shows as sent.
 */
export function EsignImportPdfDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useScopedRouter();
  const importForm = useImportEsignFormMutation();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<EsignImportDocumentValues>({
    resolver: zodResolver(
      esignImportDocumentSchema,
    ) as unknown as Resolver<EsignImportDocumentValues>,
    defaultValues: ESIGN_IMPORT_DOCUMENT_DEFAULTS,
  });
  const { reset, setValue, getValues, formState } = form;

  const files = useUploadFiles({
    multiple: false,
    accept: ESIGN_IMPORT_ACCEPT,
    maxSize: ESIGN_IMPORT_MAX_SIZE,
    onFilesChange: (picked) => {
      const file = picked[0]?.file;
      const next = file instanceof File ? file : null;
      setValue("file", next, { shouldValidate: formState.isSubmitted });
      if (next && !getValues("name").trim()) {
        setValue("name", nameFromFileName(next.name), { shouldValidate: formState.isSubmitted });
      }
    },
  });
  const { clearFiles } = files.actions;

  // Every opening starts empty. `clearFiles` changes identity with the inline
  // `onFilesChange`, so it stays out of the deps (it would re-run every render).
  useEffect(() => {
    if (!open) return;
    reset(ESIGN_IMPORT_DOCUMENT_DEFAULTS);
    clearFiles();
    setServerError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onSubmit = (values: EsignImportDocumentValues) => {
    setServerError(null);
    importForm.mutate(importDocumentToBody(values), {
      onSuccess: (created) => {
        onOpenChange(false);
        router.push(esignDocumentEditorHref(created.uuid));
      },
      onError: (error) => setServerError(getErrorMessage(error)),
    });
  };

  const fileError = formState.errors.file?.message;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!importForm.isPending) onOpenChange(next);
      }}
      title="Import a PDF"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Import"
          pendingLabel="Importing…"
          isPending={importForm.isPending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3"
          noValidate
        >
          <EsignServerError message={serverError} />
          <div className="flex flex-col gap-1">
            <UploadDropzone
              files={files}
              title="Drag and drop the PDF here, or click to browse"
              caption="A PDF up to 15 MB, not password-protected. You place the fields on it next."
              captionClassName="leading-5 text-label-tertiary"
              icon={
                <IconShare01 className="mb-2.5 size-8 text-label-secondary" aria-hidden="true" />
              }
              zoneClassName="h-45 bg-surface-card"
              disabled={importForm.isPending}
            />
            {fileError ? (
              <p role="alert" className="text-sm/5 font-medium text-accent-red">
                {fileError}
              </p>
            ) : null}
          </div>
          <EditFieldRow>
            <EditTextField control={form.control} name="name" label="Name" required />
            <EditTextField
              control={form.control}
              name="rule"
              label="Rule"
              placeholder="e.g. 49 CFR 376.12"
            />
          </EditFieldRow>
        </form>
      </Form>
    </FormModal>
  );
}
