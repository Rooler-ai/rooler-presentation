"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";

import type { FileWithPreview } from "@/shared/hooks/use-file-upload";
import { useUploadFiles } from "@/shared/hooks";
import {
  DOCUMENT_READ_FORM_DEFAULTS,
  documentReadFormSchema,
  type DocumentReadFormValues,
} from "@/shared/schemas";
import { useSingleCompanyId } from "@/shared/tenancy";

import {
  DOCUMENT_READ_ACCEPT,
  DOCUMENT_READ_MAX_BYTES,
  DOCUMENT_READ_MAX_FILES,
  type ReadUploads,
} from "../model/document-read";
import { useSafetyDocumentRead } from "./use-safety-document-read";

/**
 * The dropzone state of a read step: the Safety reads' file kinds, count and
 * size. `onFilesChange` writes the rows to the form's `files` field, so the
 * schema's "attach the file" rule is checked as they are picked.
 */
export function useDocumentReadFiles(onFilesChange: (files: FileWithPreview[]) => void) {
  return useUploadFiles({
    onFilesChange,
    accept: DOCUMENT_READ_ACCEPT,
    maxFiles: DOCUMENT_READ_MAX_FILES,
    maxSize: DOCUMENT_READ_MAX_BYTES,
  });
}

/** The company and driver a read was made for — the next step's form starts on them. */
export interface DocumentReadFor {
  companyUuid: string;
  driverUuid: string;
}

/**
 * A create page's Auto tab before the read (`DocumentReadUploadStep` draws
 * the fields): the step's form (`documentReadFormSchema`), its dropzone, the
 * read itself (`useSafetyDocumentRead`) and `submit`, which validates, reads
 * the picked files for the driver and hands the answer to `onRead` with the
 * company and driver it was read for. `readFn` / `filesOf` are the slice's
 * (`readTicketPhotos` / `ticketFilesOf`, `readMvr` / `mvrFilesOf`).
 */
export function useDocumentReadStep<T>({
  readFn,
  filesOf,
  attachMessage,
  uploads,
}: {
  readFn: (files: File[], driverUuid: string) => Promise<T>;
  filesOf: (result: T) => readonly string[];
  /** The error under an empty dropzone. */
  attachMessage: string;
  uploads: ReadUploads;
}) {
  const schema = useMemo(
    () => documentReadFormSchema({ maxFiles: DOCUMENT_READ_MAX_FILES, attachMessage }),
    [attachMessage],
  );
  const form = useForm<DocumentReadFormValues>({
    resolver: zodResolver(schema),
    defaultValues: DOCUMENT_READ_FORM_DEFAULTS,
    mode: "all",
  });
  const { setValue, handleSubmit, control } = form;
  const driverUuid = useWatch({ control, name: "driver_uuid" });
  const singleCompanyId = useSingleCompanyId();
  const files = useDocumentReadFiles(
    // Always revalidate: the dropzone is not a registered input, so without
    // this the attachment rule stays unchecked until another field changes.
    useCallback(
      (next: FileWithPreview[]) => setValue("files", next, { shouldValidate: true }),
      [setValue],
    ),
  );
  const reader = useSafetyDocumentRead(driverUuid, readFn, { uploads, filesOf });

  const submit = (onRead: (read: T, readFor: DocumentReadFor) => void) =>
    handleSubmit((values) => {
      reader.read(files.getValidFiles(), (read) =>
        onRead(read, {
          companyUuid: values.company_uuid || singleCompanyId || "",
          driverUuid: values.driver_uuid,
        }),
      );
    });

  return { form, files, reader, submit };
}
