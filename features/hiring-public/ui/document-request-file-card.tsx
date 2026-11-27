"use client";

import { useUploadFiles } from "@/shared/hooks";
import { formatBytes } from "@/shared/hooks/use-file-upload";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { UploadDropzone } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconFile06, IconRefreshCw, IconSend01, IconUploadCloud01 } from "@/shared/ui/icons";

import { useUploadRequestedDocumentMutation } from "../hooks/use-document-requests";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_MAX_BYTES,
  documentFileProblem,
  type DocumentRequestItem,
} from "../model/document-requests";
import { DocumentRequestCardHead } from "./document-request-card-head";

/**
 * A request answered with a file (CDL front / back, medical card, other). Tap the
 * well — the phone offers the camera, its photos or a file — check the preview,
 * then Send. A failed send keeps the file, so "Try again" resends it as picked.
 */
export function DocumentRequestFileCard({
  token,
  request,
}: {
  token: string;
  request: DocumentRequestItem;
}) {
  const upload = useUploadRequestedDocumentMutation(token, request.uuid);
  const files = useUploadFiles({
    multiple: false,
    maxSize: DOCUMENT_MAX_BYTES,
    accept: DOCUMENT_ACCEPT,
  });
  const picked = files.state.files[0];
  const file = picked?.file instanceof File ? picked.file : null;
  // A 422 refused the file itself (type, size, a virus): resending it fails the same way.
  const refused = upload.isError && httpStatusOf(upload.error) === 422;
  const problem = file
    ? (documentFileProblem(file) ??
      (refused ? getApiErrorMessage(upload.error, "This file can't be sent.") : null))
    : null;
  const isImage = Boolean(file?.type.startsWith("image/") && picked?.preview);

  const send = () => {
    if (!file || problem) return;
    upload.mutate(file);
  };

  return (
    <DocumentRequestCardHead request={request}>
      {file ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface-card">
            {isImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- a blob: object URL; nothing for the optimizer to do
              <img
                src={picked?.preview}
                alt={`Preview of ${file.name}`}
                className="max-h-72 w-full bg-surface-secondary object-contain"
              />
            ) : null}
            <div className="flex items-center gap-3 px-3 py-2">
              <IconFile06 className="size-5 shrink-0 text-label-tertiary" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-label">{file.name}</span>
                <span className="text-xs font-medium text-label-tertiary">
                  {formatBytes(file.size)}
                </span>
              </div>
            </div>
          </div>

          {problem ? (
            <p role="alert" className="text-xs font-medium text-accent-red">
              {problem}
            </p>
          ) : upload.isError ? (
            <p role="alert" className="text-xs font-medium text-accent-red">
              {getApiErrorMessage(upload.error, "The file was not sent.")} Try again.
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={upload.isPending}
              onClick={() => {
                upload.reset();
                files.actions.openFileDialog();
              }}
              className="h-11 rounded-xl px-3 md:h-9"
            >
              Choose another
            </Button>
            <Button
              type="button"
              disabled={upload.isPending || Boolean(problem)}
              onClick={send}
              className="h-11 rounded-xl px-3 md:h-9"
            >
              {upload.isPending ? (
                <Spinner className="size-4" />
              ) : upload.isError ? (
                <IconRefreshCw className="size-5" />
              ) : (
                <IconSend01 className="size-5" />
              )}
              {upload.isPending ? "Sending…" : upload.isError ? "Try again" : "Send"}
            </Button>
          </div>
        </div>
      ) : null}

      {/* The well stays mounted (its input backs "Choose another"); hidden once a file is picked. */}
      <div className={file ? "hidden" : undefined}>
        <UploadDropzone
          files={files}
          title="Take a photo or choose a file"
          caption="PDF, JPG or PNG, up to 20 MB"
          captionClassName="text-label-tertiary"
          icon={<IconUploadCloud01 className="mb-1 size-6 text-label-tertiary" />}
          showFileList={false}
          zoneClassName="h-auto min-h-36 px-4 py-6 text-center"
        />
      </div>
    </DocumentRequestCardHead>
  );
}
