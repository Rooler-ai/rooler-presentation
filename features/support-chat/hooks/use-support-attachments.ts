"use client";

import { useCallback, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { supportSupportUploadAttachment } from "@/shared/api/generated/support/support";
import { formatBytes, useFileUpload, type FileWithPreview } from "@/shared/hooks/use-file-upload";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import {
  SUPPORT_ATTACHMENT_ACCEPT,
  SUPPORT_ATTACHMENT_MAX_FILE_MB,
  SUPPORT_ATTACHMENT_MAX_FILES,
  type SupportAttachment,
} from "../model/support-attachments";

export interface ComposerAttachment {
  id: string;
  name: string;
  size: string;
  /** Still on its way to the backend — the message waits for it. */
  uploading: boolean;
}

/**
 * The files picked for the message being written. Each is uploaded as soon as
 * it is picked (`POST /support/attachments`, one file per request), so sending
 * the message is just text; one that fails leaves the list and says why — the
 * backend's own sentence for a file that is too large or of the wrong type.
 *
 * Picking, the count and the size limit are `useFileUpload`'s; its refusals
 * come back as `errors`.
 */
export function useSupportAttachments() {
  /** Uploaded so far, by the picked file's id. A picked file not in here is still uploading. */
  const [uploaded, setUploaded] = useState<Record<string, SupportAttachment>>({});

  const upload = useMutation({
    mutationKey: ["support-chat", "attachment"],
    mutationFn: (file: File) => supportSupportUploadAttachment({ file }),
    onError: (error, file) => showApiErrorToast(error, `Could not attach ${file.name}.`),
  });
  const { mutateAsync } = upload;

  const [
    { files, errors },
    { addFiles, removeFile, clearFiles, clearErrors, openFileDialog, getInputProps },
  ] = useFileUpload({
    accept: SUPPORT_ATTACHMENT_ACCEPT,
    maxFiles: SUPPORT_ATTACHMENT_MAX_FILES,
    maxSize: SUPPORT_ATTACHMENT_MAX_FILE_MB * 1024 * 1024,
    multiple: true,
    onFilesAdded: (added: FileWithPreview[]) => {
      for (const { id, file } of added) {
        if (!(file instanceof File)) continue;
        mutateAsync(file).then(
          (result) =>
            setUploaded((prev) => ({
              ...prev,
              [id]: { name: result.name, size: formatBytes(result.size, 1), url: result.url },
            })),
          // Said by the mutation's `onError`; the file just leaves the list.
          () => removeFile(id),
        );
      }
    },
  });

  const items = useMemo<ComposerAttachment[]>(
    () =>
      files.map(({ id, file }) => ({
        id,
        name: file.name,
        size: formatBytes(file.size, 1),
        uploading: !(id in uploaded),
      })),
    [files, uploaded],
  );

  /** In the order they were picked; a file removed mid-upload is simply not among them. */
  const ready = useMemo(
    () => files.flatMap(({ id }) => (uploaded[id] ? [uploaded[id]] : [])),
    [files, uploaded],
  );

  const clear = useCallback(() => {
    clearFiles();
    setUploaded({});
  }, [clearFiles]);

  return {
    items,
    ready,
    isUploading: items.some((item) => item.uploading),
    /** What `useFileUpload` refused: too many, too large, the wrong type. */
    errors,
    clearErrors,
    add: addFiles,
    remove: removeFile,
    clear,
    openFileDialog,
    getInputProps,
  };
}
