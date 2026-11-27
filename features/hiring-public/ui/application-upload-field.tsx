"use client";

import { useEffect, useRef } from "react";

import { useUploadFiles } from "@/shared/hooks";
import { formatDate } from "@/shared/lib/format";
import { UploadDropzone } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconCheckCircle, IconFile06, IconUploadCloud01 } from "@/shared/ui/icons";

import { useUploadApplicationFileMutation } from "../hooks/use-application-mutations";
import { MAX_UPLOAD_BYTES, type ApplicationUpload } from "../model/application-form";

/**
 * A `file` item: the dashed well uploads the moment a file is picked
 * (`POST …/files` with its `doc_type`), then lists what is on file. A slot
 * (CDL, medical card) holds one file — a new pick replaces it; page 16's
 * supporting documents add up. 10 MB and the types are checked here too, so a
 * wrong file is refused before it is sent.
 */
export function ApplicationUploadField({
  token,
  label,
  hint,
  accept,
  docType,
  disabledReason,
  uploaded,
  onUploaded,
}: {
  token: string;
  label: string;
  hint: string | null;
  accept: string[];
  /** `null` until page 16's document type is picked. */
  docType: string | null;
  /** Why the well is off (no document type yet). */
  disabledReason?: string | null;
  uploaded: ApplicationUpload[];
  onUploaded: (upload: ApplicationUpload) => void;
}) {
  const upload = useUploadApplicationFileMutation(token);
  const files = useUploadFiles({
    multiple: false,
    maxSize: MAX_UPLOAD_BYTES,
    accept: accept.join(","),
  });
  const picked = files.state.files[0]?.file;
  const { clearFiles } = files.actions;
  const { mutate } = upload;
  const onUploadedRef = useRef(onUploaded);
  useEffect(() => {
    onUploadedRef.current = onUploaded;
  });

  // Send a pick as soon as it passes the size / type check, then empty the well.
  // (Not from `onFilesChange`: that runs inside a state updater, twice in dev.)
  const sent = useRef<File | null>(null);
  useEffect(() => {
    if (!(picked instanceof File) || !docType || sent.current === picked) return;
    sent.current = picked;
    mutate(
      { docType, file: picked },
      {
        onSuccess: (result) => onUploadedRef.current(result),
        onSettled: () => clearFiles(),
      },
    );
  }, [picked, docType, mutate, clearFiles]);
  const disabled = !docType || upload.isPending;

  return (
    <div className="flex flex-col gap-2">
      <UploadDropzone
        files={files}
        title={upload.isPending ? "Uploading…" : label}
        caption={disabledReason && !docType ? disabledReason : (hint ?? undefined)}
        captionClassName="text-label-tertiary"
        icon={
          upload.isPending ? (
            <Spinner className="mb-1 size-6 text-label-tertiary" />
          ) : (
            <IconUploadCloud01 className="mb-1 size-6 text-label-tertiary" />
          )
        }
        showFileList={false}
        disabled={disabled}
        zoneClassName="h-auto min-h-36 px-4 py-6 text-center"
      />
      {uploaded.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {uploaded.map((file) => (
            <li
              key={file.file_uuid}
              className="flex items-center gap-3 rounded-xl border border-line bg-surface-card px-3 py-2"
            >
              <IconFile06 className="size-5 shrink-0 text-label-tertiary" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-label">{file.filename}</span>
                <span className="text-xs font-medium text-label-tertiary">
                  Uploaded {formatDate(file.uploaded_at)}
                </span>
              </div>
              <IconCheckCircle
                className="size-5 shrink-0 text-accent-green"
                aria-label="Uploaded"
              />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
