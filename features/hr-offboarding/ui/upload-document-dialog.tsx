"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { FileUp, X } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import { useUploadTaskDocumentMutation } from "../hooks/use-task-mutations";

export interface UploadDocumentDialogProps {
  open: boolean;
  taskUuid: string | null;
  taskTitle: string;
  requiresApproval: boolean;
  onClose: () => void;
}

export function UploadDocumentDialog({
  open,
  taskUuid,
  taskTitle,
  requiresApproval,
  onClose,
}: UploadDocumentDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mutation = useUploadTaskDocumentMutation();

  useEffect(() => {
    if (open) {
      setFile(null);
      setIsDragging(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }, [open]);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    // Only flip off when the cursor leaves the zone entirely, not when it
    // moves onto a child element.
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const next = e.dataTransfer.files?.[0];
    if (next) setFile(next);
  };

  const handleSubmit = async () => {
    if (!taskUuid || !file) return;
    try {
      /* The endpoint takes a list now — a task can hold several uploads, and
         the row renders one chip per document. This dialog still sends one at
         a time; picking several at once is its own change. */
      await mutation.mutateAsync({ taskUuid, data: { files: [file] } });
      showSuccessToast(
        requiresApproval ? "Uploaded — awaiting approval" : "Uploaded — task completed",
      );
      onClose();
    } catch (e) {
      showErrorToast(getErrorMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Upload document</DialogTitle>
          <DialogDescription>
            {taskTitle}
            {requiresApproval ? (
              <span className="mt-1 block text-xs text-muted-foreground">
                A reviewer will sign off before the task completes.
              </span>
            ) : null}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="task-file">File</Label>
          {/* Hidden native input — its built-in labels are rendered by the
              browser in the OS locale, so we hide it behind a dropzone we
              fully control. */}
          <input
            ref={inputRef}
            id="task-file"
            type="file"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload file"
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragEnter={handleDragOver}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-input p-4 text-center transition-colors",
              "hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              isDragging && "border-ring bg-accent/60",
            )}
          >
            {file ? (
              <div className="flex w-full items-center gap-3">
                <div
                  className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-background"
                  aria-hidden
                >
                  <FileUp className="size-4 opacity-60" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col items-start text-left">
                  <span className="w-full truncate text-sm font-medium">{file.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {(file.size / 1024).toFixed(1)} KB · click to replace
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    if (inputRef.current) inputRef.current.value = "";
                  }}
                  aria-label="Remove file"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <div
                  className="mb-2 flex size-10 shrink-0 items-center justify-center rounded-full border bg-background"
                  aria-hidden
                >
                  <FileUp className="size-4 opacity-60" />
                </div>
                <p className="text-sm font-medium">Drop a file here</p>
                <p className="text-xs text-muted-foreground">or click to browse</p>
              </>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!file || mutation.isPending}>
            {mutation.isPending ? <Spinner className="mr-2" /> : null}
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
