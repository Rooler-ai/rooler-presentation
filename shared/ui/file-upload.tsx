"use client";

import { useState, type ReactNode } from "react";
import {
  AlertCircleIcon,
  FileArchiveIcon,
  FileIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileUpIcon,
  HeadphonesIcon,
  ImageIcon,
  VideoIcon,
  XIcon,
} from "lucide-react";

import { formatBytes, useFileUpload } from "@/shared/hooks/use-file-upload";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Spinner } from "@/shared/ui/components/spinner";

const getFileIcon = (file: { file: File | { type: string; name: string } }) => {
  const fileType = file.file instanceof File ? file.file.type : file.file.type;
  const fileName = file.file instanceof File ? file.file.name : file.file.name;

  if (
    fileType.includes("pdf") ||
    fileName.endsWith(".pdf") ||
    fileType.includes("word") ||
    fileName.endsWith(".doc") ||
    fileName.endsWith(".docx")
  ) {
    return <FileTextIcon className="size-4 opacity-60" />;
  }
  if (
    fileType.includes("zip") ||
    fileType.includes("archive") ||
    fileName.endsWith(".zip") ||
    fileName.endsWith(".rar")
  ) {
    return <FileArchiveIcon className="size-4 opacity-60" />;
  }
  if (fileType.includes("excel") || fileName.endsWith(".xls") || fileName.endsWith(".xlsx")) {
    return <FileSpreadsheetIcon className="size-4 opacity-60" />;
  }
  if (fileType.includes("video/")) {
    return <VideoIcon className="size-4 opacity-60" />;
  }
  if (fileType.includes("audio/")) {
    return <HeadphonesIcon className="size-4 opacity-60" />;
  }
  if (fileType.startsWith("image/")) {
    return <ImageIcon className="size-4 opacity-60" />;
  }
  return <FileIcon className="size-4 opacity-60" />;
};

export interface FileUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpload: (files: File[]) => void | Promise<void>;
  folderName?: string;
  maxSize?: number;
  maxFiles?: number;
  /** Rendered above the drop zone, e.g. a folder picker that decides where the files go. */
  beforeDropzone?: ReactNode;
}

export function FileUploadDialog({
  open,
  onOpenChange,
  onUpload,
  folderName,
  maxSize = 50 * 1024 * 1024,
  maxFiles = 10,
  beforeDropzone,
}: FileUploadDialogProps) {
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
  ] = useFileUpload({
    multiple: true,
    maxFiles,
    maxSize,
  });

  // Provisioned folders are snake_case ("cdl_front"); a typed name ("CDL Front")
  // is already how the user wants it read.
  const formatFolderName = (name: string) => {
    if (!name.includes("_")) return name;
    return name
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  };

  const handleUpload = async () => {
    setIsUploading(true);
    try {
      const actualFiles = files.map((f) =>
        f.file instanceof File
          ? f.file
          : new File([f.file.name], f.file.name, { type: f.file.type }),
      );
      await onUpload(actualFiles);
      clearFiles();
      onOpenChange(false);
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen && !isUploading) {
      clearFiles();
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {/* Every file-upload modal is 660px (Figma 5538:80359). */}
      <DialogContent className="max-w-[95vw] sm:max-w-[660px]">
        <DialogHeader>
          <DialogTitle>Upload Files</DialogTitle>
          <DialogDescription>
            {folderName
              ? `Upload files to "${formatFolderName(folderName)}" folder`
              : "Upload files to the selected folder"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2 overflow-hidden">
          {beforeDropzone}
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload files"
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
            className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-input p-4 transition-colors hover:bg-accent/50 has-disabled:pointer-events-none has-disabled:opacity-50 has-[input:focus]:border-ring has-[input:focus]:ring-[3px] has-[input:focus]:ring-ring/50 data-[dragging=true]:bg-accent/50"
          >
            <input {...getInputProps()} className="sr-only" aria-label="Upload files" />

            <div className="flex flex-col items-center justify-center text-center">
              <div
                className="mb-2 flex size-11 shrink-0 items-center justify-center rounded-full border bg-background"
                aria-hidden="true"
              >
                <FileUpIcon className="size-4 opacity-60" />
              </div>
              <p className="mb-1.5 text-sm font-medium">Upload files</p>
              <p className="mb-2 text-xs text-muted-foreground">Drag & drop or click to browse</p>
              <div className="flex flex-wrap justify-center gap-1 text-xs text-muted-foreground/70">
                <span>All files</span>
                <span>∙</span>
                <span>Max {maxFiles} files</span>
                <span>∙</span>
                <span>Up to {formatBytes(maxSize)}</span>
              </div>
            </div>
          </div>

          {errors.length > 0 ? (
            <div className="flex items-center gap-1 text-xs text-destructive" role="alert">
              <AlertCircleIcon className="size-3 shrink-0" />
              <span>{errors[0]}</span>
            </div>
          ) : null}

          {files.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-background p-2 pe-3 min-w-0"
                >
                  <div className="flex items-center gap-3 overflow-hidden min-w-0 flex-1">
                    <div className="flex aspect-square size-10 shrink-0 items-center justify-center rounded border">
                      {getFileIcon(file)}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden">
                      <p
                        className="truncate text-[13px] font-medium break-all line-clamp-1"
                        title={file.file instanceof File ? file.file.name : file.file.name}
                      >
                        {file.file instanceof File ? file.file.name : file.file.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatBytes(file.file instanceof File ? file.file.size : file.file.size)}
                      </p>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => removeFile(file.id)}
                    aria-label="Remove file"
                  >
                    <XIcon className="size-4 opacity-60" />
                  </Button>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <DialogFooter className="flex gap-2">
          {/* Through `handleOpenChange`, which clears the picked files: the dialog
              stays mounted, and files left behind went into the next folder opened. */}
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isUploading}>
            Cancel
          </Button>
          <Button onClick={handleUpload} disabled={files.length === 0 || isUploading}>
            {isUploading ? (
              <>
                <Spinner className="me-2" />
                Uploading...
              </>
            ) : (
              "Upload"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
