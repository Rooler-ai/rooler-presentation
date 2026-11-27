"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { showApiErrorToast, showErrorToast } from "@/shared/ui";
import { IconImage01, IconXClose } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useUploadPtiTemplateInstructionImageMutation } from "../hooks/use-pti-template-mutations";

/** What `POST pti-templates/{uuid}/instruction-image` accepts. */
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;

export interface InstructionImageFieldProps {
  /** The step's first (and only) instruction image, or `null`. */
  imageUrl: string | null;
  onChange: (url: string | null) => void;
  /**
   * `null` while the template itself has no uuid yet (a brand-new,
   * never-saved template) — the upload endpoint is scoped to the template,
   * so there's nothing to upload against until it's saved once.
   */
  templateUuid: string | null;
}

/**
 * The step editor's instruction-image box (Figma 6524:126138): a photo or
 * diagram shown to the driver next to the step. Uploads immediately on pick
 * — this field only ever holds a URL, the array it lands in
 * (`example_image_urls`) saves with the rest of the template.
 */
export function InstructionImageField({
  imageUrl,
  onChange,
  templateUuid,
}: InstructionImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const upload = useUploadPtiTemplateInstructionImageMutation();

  const pickedUrl = useMemo(
    () => (pickedFile ? URL.createObjectURL(pickedFile) : null),
    [pickedFile],
  );
  useEffect(() => {
    if (!pickedUrl) return;
    return () => URL.revokeObjectURL(pickedUrl);
  }, [pickedUrl]);

  const shownUrl = pickedUrl ?? imageUrl;
  const disabled = templateUuid === null || upload.isPending;

  const handlePick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset first: picking the same file twice in a row fires no change event otherwise.
    event.target.value = "";
    if (!file || !templateUuid) return;

    if (!IMAGE_TYPES.includes(file.type)) {
      showErrorToast("Pick a JPEG, PNG or WebP image");
      return;
    }
    if (file.size > MAX_BYTES) {
      showErrorToast("Image must be under 10MB");
      return;
    }

    setPickedFile(file);
    upload.mutate(
      { templateUuid, image: file },
      {
        onSuccess: (result) => {
          setPickedFile(null);
          onChange(result.url);
        },
        onError: (error) => {
          setPickedFile(null);
          showApiErrorToast(error, "Couldn't upload the instruction image.");
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-1">
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={handlePick}
        disabled={disabled}
      />
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={disabled ? undefined : () => inputRef.current?.click()}
        onKeyDown={
          disabled
            ? undefined
            : (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  inputRef.current?.click();
                }
              }
        }
        className={cn(
          "group relative flex flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-dashed border-label-quaternary bg-surface-card py-10 text-center",
          !disabled && "cursor-pointer hover:bg-surface-secondary",
          disabled && "opacity-60",
        )}
      >
        {shownUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shownUrl}
            alt=""
            className={cn(
              "absolute inset-0 size-full object-cover",
              upload.isPending && "opacity-50",
            )}
          />
        ) : (
          <>
            <IconImage01 className="size-6 text-label-secondary" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-medium text-label">
                {templateUuid === null
                  ? "Save the template once to add an instruction image."
                  : "Place the image for the instructions."}
              </p>
              {templateUuid !== null ? (
                <p className="text-xs font-medium text-label-tertiary">
                  JPEG, PNG or WebP · up to 10MB
                </p>
              ) : null}
            </div>
          </>
        )}

        {shownUrl ? (
          <div className="relative z-10 flex items-center gap-2 rounded-xl bg-surface/90 px-3 py-1.5 opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
            <span className="text-sm font-medium text-label">Replace</span>
          </div>
        ) : null}
      </div>

      {shownUrl && !disabled ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setPickedFile(null);
            onChange(null);
          }}
          className="flex w-fit items-center gap-1 self-end text-xs font-medium text-label-secondary hover:text-accent-red"
        >
          <IconXClose className="size-3.5" aria-hidden="true" />
          Remove image
        </button>
      ) : null}
    </div>
  );
}
