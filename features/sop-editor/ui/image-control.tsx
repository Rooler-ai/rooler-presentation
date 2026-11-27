"use client";

import type { Editor } from "@tiptap/core";
import { useRef, useState } from "react";

import { getApiErrorMessage } from "@/shared/lib";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Spinner } from "@/shared/ui/components/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconImage01, IconUpload01 } from "@/shared/ui/icons";

import { useIsUploadingSopImage, useUploadSopImageMutation } from "../hooks/use-upload-sop-image";
import { SOP_IMAGE_ACCEPT, sopImageAltFromFileName, sopImageFileProblem } from "../lib/image-file";
import { normalizeSopLink } from "../lib/links";
import { ToolFieldError } from "./toolbar-parts";

/**
 * Insert a picture by its link, or upload one (PNG / JPG / WebP / GIF up to
 * 5 MB) to the SOP: the node keeps the answer's relative `src`
 * (`/api/v1/public/sop-images/{uuid}`), shown from the API host by
 * `SopImageNode`. The description typed here wins over the file's name.
 * Without `sopUuid` only the link is offered.
 */
export function ImageControl({ editor, sopUuid }: { editor: Editor; sopUuid?: string }) {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState("");
  const [alt, setAlt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const upload = useUploadSopImageMutation();
  const uploadingElsewhere = useIsUploadingSopImage();
  const uploading = upload.isPending;

  const onOpenChange = (next: boolean) => {
    if (next) {
      setSrc("");
      setAlt("");
      setError(null);
    }
    setOpen(next);
  };

  const insert = () => {
    const url = normalizeSopLink(src);
    if (!url || url.startsWith("mailto:")) {
      setError("Use the picture's web link (https://…).");
      return;
    }
    editor
      .chain()
      .focus()
      .insertSopImage({ src: url, alt: alt.trim() || null })
      .run();
    setOpen(false);
  };

  const uploadFile = (file: File) => {
    if (!sopUuid) return;
    const problem = sopImageFileProblem(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    upload.mutate(
      { sopUuid, file },
      {
        onSuccess: (image) => {
          if (editor.isDestroyed || !editor.isEditable) return;
          editor
            .chain()
            .focus()
            .insertSopImage({
              src: image.src,
              alt: alt.trim() || sopImageAltFromFileName(image.file_name || file.name),
            })
            .run();
          setOpen(false);
        },
        onError: (uploadError) =>
          setError(getApiErrorMessage(uploadError, "Couldn't upload the picture.")),
      },
    );
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Picture"
              className="size-8 text-label-secondary"
            >
              {uploadingElsewhere ? (
                <Spinner className="size-4" />
              ) : (
                <IconImage01 className="size-4" aria-hidden />
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Picture</TooltipContent>
      </Tooltip>
      <PopoverContent align="start" className="w-80 p-3">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            insert();
          }}
        >
          <Label htmlFor="sop-image-src">Picture link</Label>
          <Input
            id="sop-image-src"
            value={src}
            onChange={(event) => {
              setSrc(event.target.value);
              setError(null);
            }}
            placeholder="https://…"
            autoFocus
          />
          <ToolFieldError>{error}</ToolFieldError>
          <Label htmlFor="sop-image-alt">Description</Label>
          <Input
            id="sop-image-alt"
            value={alt}
            onChange={(event) => setAlt(event.target.value)}
            placeholder="What the picture shows"
          />
          <div className="flex items-center justify-end gap-2">
            {sopUuid ? (
              <>
                <input
                  ref={fileInput}
                  type="file"
                  accept={SOP_IMAGE_ACCEPT}
                  className="hidden"
                  aria-hidden
                  tabIndex={-1}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) uploadFile(file);
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={uploading}
                  onClick={() => fileInput.current?.click()}
                >
                  {uploading ? (
                    <Spinner className="size-4" />
                  ) : (
                    <IconUpload01 className="size-4" aria-hidden />
                  )}
                  {uploading ? "Uploading…" : "Upload"}
                </Button>
              </>
            ) : null}
            <Button type="submit" size="sm" disabled={uploading}>
              Insert
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
