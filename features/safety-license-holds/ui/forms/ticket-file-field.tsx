"use client";

import { useEffect, useRef } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";

import { openDocumentFile } from "@/entities/document-slots";
// Deep import: the `entities/safety` barrel doesn't re-export the upload hook.
import { TICKET_FILE_ACCEPT, useTicketFileUpload, type TicketFilePurpose } from "@/entities/safety";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconEye, IconFile06, IconTrash01, IconUpload01 } from "@/shared/ui/icons";

interface TicketFileFieldProps<T extends FieldValues> {
  control: Control<T>;
  /** A string field holding the uploaded file's uuid (`""` = none). */
  name: FieldPath<T>;
  label: string;
  /** What the file is, for `POST /safety/ticket-files` (`signed_notice`, `state_letter`…). */
  purpose: TicketFilePurpose;
  /** Whose file it is; empty until a driver is picked. */
  driverUuid: string;
  required?: boolean;
  /** Shown while no driver is picked yet. */
  needsDriverHint?: string;
  /** Told when an upload starts and ends — the dialog blocks Save and closing meanwhile. */
  onUploadingChange?: (uploading: boolean) => void;
}

/**
 * One attached file as a form field: "Attach" picks a file and uploads it with
 * `useTicketFileUpload` (`POST /safety/ticket-files`, filed on the driver), the
 * field keeps its uuid; once attached the row offers View and Remove (Remove
 * only clears the field). The hook drops a finished upload when the driver
 * changed meanwhile. Without `citation:manage` or
 * `cdl_disqualification:record` (`canAttach`) the control is off.
 */
export function TicketFileField<T extends FieldValues>({
  control,
  name,
  label,
  purpose,
  driverUuid,
  required,
  needsDriverHint = "Pick the driver first.",
  onUploadingChange,
}: TicketFileFieldProps<T>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { uploadFile, isUploading, canAttach } = useTicketFileUpload(driverUuid);

  useEffect(() => {
    onUploadingChange?.(isUploading);
  }, [isUploading, onUploadingChange]);

  // An unmount mid-upload (the dialog closed) must not leave the dialog blocked.
  useEffect(() => () => onUploadingChange?.(false), [onUploadingChange]);

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const value = typeof field.value === "string" ? field.value : "";
        return (
          <FormItem className="flex flex-col gap-1.5">
            <div className="flex min-h-12 items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2">
              <IconFile06 className="size-5 shrink-0 text-label-secondary" aria-hidden />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium text-label">
                  {label}
                  {required ? <span className="text-accent-red"> *</span> : null}
                </span>
                <span className="text-xs text-label-secondary">
                  {value
                    ? "Attached — filed in the driver's documents"
                    : !canAttach
                      ? "You don't have permission to attach files here."
                      : driverUuid
                        ? "PDF or image, up to 25 MB"
                        : needsDriverHint}
                </span>
              </div>
              <FormControl>
                <input
                  ref={inputRef}
                  type="file"
                  accept={TICKET_FILE_ACCEPT}
                  className="hidden"
                  aria-label={label}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) uploadFile(file, purpose, (uuid) => field.onChange(uuid));
                  }}
                />
              </FormControl>
              {value ? (
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 px-2.5"
                    disabled={isUploading}
                    onClick={() =>
                      void openDocumentFile(
                        { type: "driver", uuid: driverUuid },
                        value,
                        "view",
                      ).catch((error: unknown) =>
                        showApiErrorToast(error, "Couldn't open the file"),
                      )
                    }
                  >
                    <IconEye className="size-4" aria-hidden />
                    View
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label={`Remove ${label.toLowerCase()}`}
                    disabled={isUploading}
                    onClick={() => field.onChange("")}
                  >
                    <IconTrash01 className="size-4" aria-hidden />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 px-2.5"
                  disabled={!canAttach || !driverUuid || isUploading}
                  onClick={() => inputRef.current?.click()}
                >
                  {isUploading ? (
                    <Spinner className="size-4" />
                  ) : (
                    <IconUpload01 className="size-4" aria-hidden />
                  )}
                  {isUploading ? "Uploading…" : "Attach"}
                </Button>
              )}
            </div>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
