"use client";

import { useState } from "react";

import { useUploadFiles } from "@/shared/hooks";
import { UploadDropzone } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconTrash01, IconUploadCloud01 } from "@/shared/ui/icons";

import { useUploadAnnouncementImageMutation } from "../hooks/use-announcement-authoring";
import { imageUploadErrorMessage } from "../model/api-errors";
import { ANNOUNCEMENT_IMAGE_MAX_BYTES, ANNOUNCEMENT_IMAGE_TYPES } from "../model/template-catalog";

export type AnnouncementImageFieldProps = {
  /** `template.image_url` — the uploaded `https://` address, `""` while none. */
  value: string;
  onChange: (url: string) => void;
  error?: string;
  disabled?: boolean;
};

/**
 * The image of an image template: pick or drop a JPEG / PNG / WebP / GIF up to
 * 5 MB, uploaded at once (`POST /announcements/manage/images`) and its public
 * `https://` address put in `image_url`; a 413 / 422 shows under the field.
 */
export function AnnouncementImageField({
  value,
  onChange,
  error,
  disabled,
}: AnnouncementImageFieldProps) {
  const upload = useUploadAnnouncementImageMutation();
  const [uploadError, setUploadError] = useState<string | null>(null);

  const files = useUploadFiles({
    multiple: false,
    maxSize: ANNOUNCEMENT_IMAGE_MAX_BYTES,
    accept: ANNOUNCEMENT_IMAGE_TYPES.join(","),
    onFilesChange: (picked) => {
      const file = picked[0]?.file;
      if (!(file instanceof File)) return;
      setUploadError(null);
      if (!ANNOUNCEMENT_IMAGE_TYPES.includes(file.type)) {
        setUploadError("Use a JPEG, PNG, WebP or GIF image.");
        files.actions.clearFiles();
        return;
      }
      upload.mutate(file, {
        onSuccess: ({ url }) => onChange(url),
        onError: (uploadFailure) => setUploadError(imageUploadErrorMessage(uploadFailure)),
        onSettled: () => files.actions.clearFiles(),
      });
    },
  });

  // The picker's own size / type refusal too — the dropzone that lists it is gone once an image is set.
  const message = uploadError ?? (value ? files.state.errors[0] : undefined) ?? error;

  return (
    <div className="flex flex-col gap-2">
      {value ? (
        <div className="flex items-center gap-3 rounded-xl border border-line p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- an uploaded asset on the public bucket */}
          <img
            src={value}
            alt=""
            className="h-16 w-24 shrink-0 rounded-lg bg-surface-secondary object-cover"
          />
          <span className="min-w-0 flex-1 truncate text-xs leading-[18px] text-label-secondary">
            {value}
          </span>
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-lg border-line px-3 text-sm"
            disabled={disabled || upload.isPending}
            onClick={() => files.actions.openFileDialog()}
          >
            {upload.isPending ? <Spinner className="size-4" /> : <IconUploadCloud01 aria-hidden />}
            Replace
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="size-8 shrink-0 rounded-lg border border-line p-0 hover:text-accent-red [&_svg]:size-4"
            aria-label="Remove the image"
            disabled={disabled || upload.isPending}
            onClick={() => onChange("")}
          >
            <IconTrash01 aria-hidden />
          </Button>
          <input {...files.actions.getInputProps()} className="sr-only" aria-hidden tabIndex={-1} />
        </div>
      ) : (
        <div className="relative">
          <UploadDropzone
            files={files}
            title={upload.isPending ? "Uploading…" : "Upload image"}
            caption="JPEG, PNG, WebP or GIF, up to 5 MB"
            showFileList={false}
            disabled={disabled || upload.isPending}
          />
        </div>
      )}
      {message ? <p className="text-xs leading-[18px] text-accent-red">{message}</p> : null}
    </div>
  );
}
