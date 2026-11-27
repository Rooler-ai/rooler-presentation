"use client";

import { memo, type ReactNode } from "react";
import {
  AlertCircleIcon,
  FileArchiveIcon,
  FileIcon,
  FileSpreadsheetIcon,
  FileText,
  HeadphonesIcon,
  ImageIcon,
  VideoIcon,
  X,
} from "lucide-react";

import { formatBytes } from "@/shared/hooks/use-file-upload";
import { cn } from "@/shared/lib/cn";
import type { UploadFiles } from "@/shared/hooks/use-upload-files";
import { Button } from "@/shared/ui/components/button";

/** Glyph for a picked file, by mime type with a filename fallback. */
const getFileIcon = (file: { file: File | { type: string; name: string } }) => {
  const { type, name } = file.file;

  if (
    type.includes("pdf") ||
    name.endsWith(".pdf") ||
    type.includes("word") ||
    name.endsWith(".doc") ||
    name.endsWith(".docx")
  ) {
    return <FileText className="size-4 opacity-60" />;
  }
  if (
    type.includes("zip") ||
    type.includes("archive") ||
    name.endsWith(".zip") ||
    name.endsWith(".rar")
  ) {
    return <FileArchiveIcon className="size-4 opacity-60" />;
  }
  if (type.includes("excel") || name.endsWith(".xls") || name.endsWith(".xlsx")) {
    return <FileSpreadsheetIcon className="size-4 opacity-60" />;
  }
  if (type.includes("video/")) return <VideoIcon className="size-4 opacity-60" />;
  if (type.includes("audio/")) return <HeadphonesIcon className="size-4 opacity-60" />;
  if (type.startsWith("image/")) return <ImageIcon className="size-4 opacity-60" />;
  return <FileIcon className="size-4 opacity-60" />;
};

export interface UploadDropzoneProps {
  /** The dropzone's state — `useUploadFiles()` (`@/shared/hooks`), passed whole. */
  files: UploadFiles;
  /** Headline inside the zone. */
  title?: string;
  /** The blue line under it, naming what the screen accepts. */
  caption?: string;
  /** Restyles the dashed zone itself — e.g. a taller, grey well inside a modal. */
  zoneClassName?: string;
  /** `false`: the caller draws the picked file itself (the zone's errors still show). */
  showFileList?: boolean;
  /** A glyph above the headline (the candidate document modal's 32px share-01); the caller spaces it. */
  icon?: ReactNode;
  /** Restyles the caption line — e.g. tertiary instead of the default blue. */
  captionClassName?: string;
  /** The zone takes no click, drop or keyboard pick and reads as unavailable; wrap it to say why. */
  disabled?: boolean;
}

/**
 * Dashed "drop files here" zone plus the picked-file rows beneath it — the
 * attachment well of the create pages (Figma 2144:175792 create-load,
 * 2602:50557 create-claim). The copy is per-screen: what a page accepts is
 * its own business, the frame is shared.
 */
export const UploadDropzone = memo(function UploadDropzone({
  files,
  title = "Upload file",
  caption = "Drag & drop or click to browse",
  zoneClassName,
  showFileList = true,
  icon,
  captionClassName,
  disabled = false,
}: UploadDropzoneProps) {
  const { state, actions, handleDropZoneKeyDown } = files;

  return (
    <div className="flex w-full flex-col gap-2">
      <div
        role="button"
        tabIndex={0}
        aria-disabled={disabled || undefined}
        onClick={disabled ? undefined : actions.openFileDialog}
        onKeyDown={disabled ? undefined : handleDropZoneKeyDown}
        onDragEnter={disabled ? undefined : actions.handleDragEnter}
        onDragLeave={disabled ? undefined : actions.handleDragLeave}
        onDragOver={disabled ? (event) => event.preventDefault() : actions.handleDragOver}
        onDrop={disabled ? (event) => event.preventDefault() : actions.handleDrop}
        data-dragging={state.isDragging || undefined}
        className={cn(
          "flex h-[150px] w-full flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line bg-surface transition-colors has-[input:focus]:border-ring has-[input:focus]:ring-[3px] has-[input:focus]:ring-ring/50 data-[dragging=true]:bg-surface-secondary",
          !disabled && "cursor-pointer hover:bg-surface-secondary",
          zoneClassName,
          disabled &&
            "cursor-default opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-primary",
        )}
      >
        <input
          {...actions.getInputProps()}
          disabled={disabled}
          className="sr-only"
          aria-label="Upload files"
        />
        {icon}
        <p className="text-base leading-[22px] font-medium text-label">{title}</p>
        <p className={cn("text-sm font-medium text-primary", captionClassName)}>{caption}</p>
      </div>

      {state.errors.length > 0 ? (
        <div className="flex items-center gap-1 text-xs text-destructive" role="alert">
          <AlertCircleIcon className="size-3 shrink-0" />
          <span>{state.errors[0]}</span>
        </div>
      ) : null}

      {showFileList && state.files.length > 0 ? (
        <div className="flex flex-col gap-2">
          {state.files.map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface p-2 pe-3"
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="flex aspect-square size-10 shrink-0 items-center justify-center rounded-lg border border-line">
                  {getFileIcon(file)}
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="truncate text-[13px] font-medium text-label">{file.file.name}</p>
                  <p className="text-xs text-label-secondary">{formatBytes(file.file.size)}</p>
                </div>
              </div>

              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="-me-2 size-8 text-label-secondary hover:bg-transparent hover:text-label"
                onClick={() => actions.removeFile(file.id)}
                aria-label="Remove file"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
});
