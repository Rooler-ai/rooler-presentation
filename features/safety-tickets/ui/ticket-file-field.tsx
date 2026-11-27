"use client";

import { useEffect, useRef, useState } from "react";

import { viewStoredFile } from "@/entities/document-slots";
import { TICKET_FILE_ACCEPT, useTicketFileUpload, type TicketFilePurpose } from "@/entities/safety";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAttachment01, IconEye, IconXClose } from "@/shared/ui/icons";

/** Open a stored ticket file in a new tab; a failure is reported and toasted. */
export async function openTicketFile(fileUuid: string): Promise<void> {
  try {
    await viewStoredFile(fileUuid);
  } catch (error) {
    logger.captureException(error, { source: "safety-tickets.file-view" });
    showApiErrorToast(error, "Couldn't open the file.");
  }
}

/** Why View is off: the File Manager link needs both permissions. */
const VIEW_NEEDS = "Opening files needs permission to read files and drivers.";

/**
 * View for a stored ticket file. The link comes from the File Manager
 * (`GET /file-manager/files/{uuid}/url`), which needs `file:read` and
 * `driver:read` (the file is stored on the driver): without them View is off
 * with a tooltip saying why.
 */
export function TicketFileViewButton({ fileUuid }: { fileUuid: string }) {
  const canFiles = useCan(PERMISSIONS.FILE_READ);
  const canDrivers = useCan(PERMISSIONS.DRIVER_READ);
  const allowed = canFiles && canDrivers;
  return (
    <span title={allowed ? undefined : VIEW_NEEDS} className="inline-flex">
      <Button
        type="button"
        variant="ghost"
        className="h-8 gap-1 rounded-lg px-2"
        disabled={!allowed}
        onClick={() => void openTicketFile(fileUuid)}
      >
        <IconEye className="size-4" aria-hidden />
        View
      </Button>
    </span>
  );
}

/**
 * One attached file on a ticket form — the ticket photo (`ticket_photo`) or
 * the court's proof (`court_proof`). Picking a file uploads it at once
 * (`POST /safety/ticket-files`, 25 MB) and hands the new uuid to `onChange`;
 * the row then shows the file's name with View and Remove. A file already on
 * the ticket shows as `savedLabel` (the read carries only its uuid).
 *
 * Without `citation:manage` / `cdl_disqualification:record` the picker is
 * replaced by a hint; without a driver it waits for one (the file is stored
 * on the driver). `onUploadingChange` lets the dialog hold its Save while an
 * upload runs.
 */
export function TicketFileField({
  label,
  purpose,
  driverUuid,
  value,
  onChange,
  onUploadingChange,
  savedLabel,
  disabled,
}: {
  label: string;
  purpose: TicketFilePurpose;
  driverUuid: string;
  /** The file's uuid; `""` = none. */
  value: string;
  onChange: (fileUuid: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
  /** How a file that was already on the ticket is named. */
  savedLabel: string;
  disabled?: boolean;
}) {
  const { uploadFile, isUploading, canAttach } = useTicketFileUpload(driverUuid);
  const input = useRef<HTMLInputElement>(null);
  // The name of the file picked here, for the row (keyed by its uuid).
  const [picked, setPicked] = useState<{ uuid: string; name: string } | null>(null);
  const name = value ? (picked?.uuid === value ? picked.name : savedLabel) : null;

  const onPick = (file: File | undefined) => {
    if (!file) return;
    uploadFile(file, purpose, (uuid) => {
      setPicked({ uuid, name: file.name });
      onChange(uuid);
    });
  };

  // The dialog holds its Save while an upload runs.
  useEffect(() => {
    onUploadingChange?.(isUploading);
  }, [isUploading, onUploadingChange]);
  useEffect(() => () => onUploadingChange?.(false), [onUploadingChange]);

  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs/4 font-medium text-label-secondary">{label}</p>
      {name ? (
        <div className="flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 py-1.5">
          <IconAttachment01 className="size-4 shrink-0 text-label-tertiary" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-sm/5 font-medium text-label">{name}</span>
          <TicketFileViewButton fileUuid={value} />
          <Button
            type="button"
            variant="ghost"
            className="size-8 rounded-lg p-0"
            aria-label={`Remove ${name}`}
            disabled={disabled || isUploading}
            onClick={() => onChange("")}
          >
            <IconXClose className="size-4" aria-hidden />
          </Button>
        </div>
      ) : !canAttach ? (
        <p className="text-[13px]/5 text-label-secondary">
          Attaching files needs permission to manage tickets — ask an admin.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 gap-1.5 rounded-xl border-line px-3 shadow-none"
            disabled={disabled || isUploading || !driverUuid}
            onClick={() => input.current?.click()}
          >
            {isUploading ? (
              <Spinner className="size-4" />
            ) : (
              <IconAttachment01 className="size-4" aria-hidden />
            )}
            {isUploading ? "Uploading…" : "Attach a file"}
          </Button>
          <span className="text-[13px]/5 text-label-tertiary">
            {driverUuid ? "PDF or a photo, up to 25 MB." : "Pick the driver first."}
          </span>
          <input
            ref={input}
            type="file"
            accept={TICKET_FILE_ACCEPT}
            className="hidden"
            onChange={(event) => {
              onPick(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
      )}
    </div>
  );
}
