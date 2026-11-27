"use client";

import { useEffect, useState } from "react";
import { AlertCircleIcon, XIcon } from "lucide-react";

import type { FolderRead as Folder } from "@/shared/api/generated/models";
import { formatBytes, useFileUpload } from "@/shared/hooks/use-file-upload";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { capitalize } from "@/shared/lib/format";

const MAX_SIZE = 50 * 1024 * 1024;
const MAX_FILES = 10;

const formatFolderDisplayName = (name: string) =>
  name
    .split("_")
    .map((word) => capitalize(word))
    .join(" ");

export interface DocumentUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Folders the file can be filed under — the "File type" select. */
  folders: Folder[];
  onUpload: (folderUuid: string, files: File[]) => void | Promise<void>;
}

/**
 * "Add file" dialog for an entity's Documents tab (Figma 1749:125699): pick the
 * target folder from the "File type" select, drop or browse for files, then
 * save. Reuses the shared drag-and-drop hook; the layout is bespoke to the
 * Figma (folder select at the top, no folder selector exists on the shared one).
 */
export function DocumentUploadDialog({
  open,
  onOpenChange,
  folders,
  onUpload,
}: DocumentUploadDialogProps) {
  const [folderId, setFolderId] = useState<string>("");
  const [isUploading, setIsUploading] = useState(false);

  const [
    { files, isDragging, errors },
    {
      handleDragEnter,
      handleDragLeave,
      handleDragOver,
      handleDrop,
      openFileDialog,
      removeFile,
      clearFiles,
      getInputProps,
    },
  ] = useFileUpload({ multiple: true, maxFiles: MAX_FILES, maxSize: MAX_SIZE });

  // Default the select to the first folder (or keep a still-valid choice) each
  // time the dialog opens.
  useEffect(() => {
    const first = folders[0];
    if (!open || !first) return;
    setFolderId((prev) => (folders.some((f) => f.uuid === prev) ? prev : first.uuid));
  }, [open, folders]);

  const handleOpenChange = (next: boolean) => {
    if (!next && !isUploading) clearFiles();
    onOpenChange(next);
  };

  const handleSave = async () => {
    if (!folderId || files.length === 0) return;
    setIsUploading(true);
    try {
      const actualFiles = files.map((f) =>
        f.file instanceof File ? f.file : new File([], f.file.name, { type: f.file.type }),
      );
      await onUpload(folderId, actualFiles);
      clearFiles();
      onOpenChange(false);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[660px]"
      >
        <DialogHeader className="flex-row items-center justify-between space-y-0 border-b border-line px-4 py-3 text-left">
          <DialogTitle className="text-xl font-medium text-label">Add file</DialogTitle>
          <DialogClose
            className="text-base font-medium text-destructive outline-none hover:opacity-70"
            disabled={isUploading}
          >
            Close
          </DialogClose>
        </DialogHeader>

        <div className="flex flex-col gap-3 border-b border-line p-4">
          <Select value={folderId} onValueChange={setFolderId}>
            <SelectTrigger className="h-[50px] w-full rounded-xl border-line px-3 py-1">
              <div className="flex min-w-0 flex-col items-start text-left">
                <span className="text-xs font-medium text-label-secondary">File type</span>
                <span className="truncate text-sm font-medium text-label">
                  <SelectValue placeholder="Select folder" />
                </span>
              </div>
            </SelectTrigger>
            <SelectContent>
              {folders.map((folder) => (
                <SelectItem key={folder.uuid} value={folder.uuid}>
                  {formatFolderDisplayName(folder.name)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div
            role="button"
            tabIndex={0}
            aria-label="Add file"
            onClick={openFileDialog}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openFileDialog();
              }
            }}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            data-dragging={isDragging || undefined}
            className={cn(
              "flex min-h-[260px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-line bg-surface-card px-6 py-14 text-center transition-colors",
              "hover:bg-surface-secondary data-[dragging=true]:bg-surface-secondary",
            )}
          >
            <input {...getInputProps()} className="sr-only" aria-label="Add file" />
            <p className="text-base font-medium text-label">Add file</p>
            <p className="text-sm font-medium text-primary">Select your file or drag &amp; drop</p>
          </div>

          {errors.length > 0 ? (
            <div className="flex items-center gap-1 text-xs text-destructive" role="alert">
              <AlertCircleIcon className="size-3 shrink-0" />
              <span>{errors[0]}</span>
            </div>
          ) : null}

          {files.length > 0 ? (
            <div className="flex max-h-40 flex-col gap-2 overflow-y-auto">
              {files.map((file) => {
                const name = file.file instanceof File ? file.file.name : file.file.name;
                const size = file.file instanceof File ? file.file.size : file.file.size;
                return (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface p-2 pe-3"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="truncate text-[13px] font-medium text-label" title={name}>
                        {name}
                      </p>
                      <p className="text-xs text-label-secondary">{formatBytes(size)}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => removeFile(file.id)}
                      aria-label={`Remove ${name}`}
                      disabled={isUploading}
                    >
                      <XIcon className="size-4 opacity-60" />
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        <DialogFooter className="gap-2 border-b border-line p-4 sm:justify-end">
          <Button
            variant="outline"
            className="w-[100px] rounded-xl"
            onClick={() => handleOpenChange(false)}
            disabled={isUploading}
          >
            Cancel
          </Button>
          <Button
            className="w-[100px] rounded-xl"
            onClick={() => void handleSave()}
            disabled={!folderId || files.length === 0 || isUploading}
          >
            {isUploading ? <Spinner className="size-4" /> : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
