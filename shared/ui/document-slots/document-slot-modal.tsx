"use client";

import type { ComponentType, ReactNode, SVGProps } from "react";

import type { UploadFiles } from "@/shared/hooks";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  IconDotsVertical,
  IconDownload01,
  IconEye,
  IconFile06,
  IconShare01,
  IconTrash01,
} from "@/shared/ui/icons";

import { FormModal } from "../form-modal";
import { UploadDropzone } from "../upload-dropzone";

export interface DocumentSlotModalFile {
  /** The file row's first line — the file's name. */
  name: string;
  /** Its second line — "Signed Oct 02, 2026", "Current until Jan 31, 2027". */
  subline: ReactNode;
  /** The ⋮ menu's actions; none given → no menu (the viewer may not open the file). */
  onView?: () => void;
  onDownload?: () => void;
  /**
   * The domain's own items between Download and Delete ("Update dates", "Read
   * again"); each runs `onSelect`, the caller opens its own dialog.
   */
  actions?: DocumentSlotModalFileAction[];
  /** A destructive "Delete" item under View / Download; the caller confirms first. */
  onDelete?: () => void;
}

export interface DocumentSlotModalFileAction {
  label: string;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  onSelect: () => void;
}

export interface DocumentSlotModalUpload {
  /** `useUploadFiles` of the caller — it decides what a picked file does. */
  files: UploadFiles;
  isPending: boolean;
  /** What the slot accepts — "PDF, JPG or PNG". */
  caption: string;
}

export interface DocumentSlotModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The slot's title — the modal's heading. */
  title: string;
  /** The file on the slot; null when nothing is on file. */
  file: DocumentSlotModalFile | null;
  /**
   * More files of the same current version, each its own row under `file` —
   * a CDL's back after its front.
   */
  moreFiles?: DocumentSlotModalFile[];
  /** Fields or notes above the upload well (an expiry date, a "shared by every truck" note). */
  beforeUpload?: ReactNode;
  /** The upload well; null when the viewer may not upload. */
  upload: DocumentSlotModalUpload | null;
  /** Shown instead of the well when nothing is on file and the viewer may not upload. */
  emptyText?: string;
}

/** The file row's ⋮ menu — View, Download, the caller's actions, and Delete when given. */
function FileMenu({ file, title }: { file: DocumentSlotModalFile; title: string }) {
  const actions = file.actions ?? [];
  if (!file.onView && !file.onDownload && !file.onDelete && actions.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Actions for ${title}`}
          className="flex shrink-0 cursor-pointer rounded-sm text-label-secondary outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <IconDotsVertical className="size-5" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {file.onView ? (
          <DropdownMenuItem onSelect={file.onView}>
            <IconEye className="mr-2 size-4" aria-hidden="true" />
            View
          </DropdownMenuItem>
        ) : null}
        {file.onDownload ? (
          <DropdownMenuItem onSelect={file.onDownload}>
            <IconDownload01 className="mr-2 size-4" aria-hidden="true" />
            Download
          </DropdownMenuItem>
        ) : null}
        {actions.map(({ label, icon: Icon, onSelect }) => (
          <DropdownMenuItem key={label} onSelect={onSelect}>
            {Icon ? <Icon className="mr-2 size-4" aria-hidden="true" /> : null}
            {label}
          </DropdownMenuItem>
        ))}
        {file.onDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={file.onDelete}>
            <IconTrash01 className="mr-2 size-4" aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * A document slot opened from its tile or rail row (Figma 5538:80359): the
 * 660px modal titled with the slot, then — when the slot holds a file — the
 * file row (16px-radius frame, 56px: a 20px file glyph, the file's name and
 * its second line, the ⋮ menu), the caller's fields, and the upload well
 * (dashed, 180px, the 32px share-01 glyph, "Drag and drop files here, or
 * click to browse", the accepted types). Presentational: what an upload does
 * is the caller's `useUploadFiles`. Pass `open={false}` while `title` is
 * empty so it fades out with its content.
 */
export function DocumentSlotModal({
  open,
  onOpenChange,
  title,
  file,
  moreFiles = [],
  beforeUpload,
  upload,
  emptyText = "Nothing on file yet.",
}: DocumentSlotModalProps) {
  return (
    <FormModal open={open} onOpenChange={onOpenChange} title={title} size="md">
      <div className="flex flex-col gap-3">
        {(file ? [file, ...moreFiles] : []).map((row, index) => (
          <div
            key={index}
            className="flex h-14 items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3 py-1"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <IconFile06 className="size-5 shrink-0 text-label" aria-hidden="true" />
              <div className="flex min-w-0 flex-col text-sm/5">
                <p className="truncate font-semibold text-label" title={row.name}>
                  {row.name}
                </p>
                <p className="truncate font-medium text-label-tertiary">{row.subline}</p>
              </div>
            </div>
            <FileMenu file={row} title={title} />
          </div>
        ))}

        {beforeUpload}

        {upload ? (
          <UploadDropzone
            files={upload.files}
            title={upload.isPending ? "Uploading…" : "Drag and drop files here, or click to browse"}
            caption={upload.caption}
            captionClassName="leading-5 text-label-tertiary"
            icon={<IconShare01 className="mb-2.5 size-8 text-label-secondary" aria-hidden="true" />}
            zoneClassName="h-45 border-label-quaternary bg-surface-card"
            showFileList={false}
            disabled={upload.isPending}
          />
        ) : !file ? (
          <p className="text-sm/5 font-medium text-label-tertiary">{emptyText}</p>
        ) : null}
      </div>
    </FormModal>
  );
}
