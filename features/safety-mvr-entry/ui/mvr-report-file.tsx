"use client";

import { useEffect, useRef, useState } from "react";

import { viewStoredFile } from "@/entities/document-slots";
import { TICKET_FILE_ACCEPT, useTicketFileUpload } from "@/entities/safety";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAttachment01, IconEye, IconXClose } from "@/shared/ui/icons";

/**
 * The MVR report on the entry form. Picking a file uploads it at once
 * (`POST /safety/ticket-files`, purpose `mvr_report`, 25 MB — allowed with
 * `citation:manage` or `cdl_disqualification:record`) and hands its uuid to
 * `onChange`; the row then shows the name with View and Remove. Without the
 * permission (`canAttach`) the picker is a hint; without a driver it waits
 * (the file is stored on the driver).
 */
export function MvrReportFile({
  driverUuid,
  value,
  onChange,
  onUploadingChange,
  disabled,
}: {
  driverUuid: string;
  /** The uploaded MVR's uuid; `""` = none. */
  value: string;
  onChange: (fileUuid: string) => void;
  onUploadingChange: (uploading: boolean) => void;
  disabled?: boolean;
}) {
  const { uploadFile, isUploading, canAttach } = useTicketFileUpload(driverUuid);
  const input = useRef<HTMLInputElement>(null);
  // The name belongs to the uuid it was uploaded as: a read that swaps the file shows no stale name.
  const [uploaded, setUploaded] = useState<{ uuid: string; name: string } | null>(null);
  const name = uploaded?.uuid === value ? uploaded.name : "";
  // The File Manager link needs file:read and driver:read (the MVR is stored on the driver).
  const canReadFiles = useCan(PERMISSIONS.FILE_READ);
  const canReadDrivers = useCan(PERMISSIONS.DRIVER_READ);
  const canView = canReadFiles && canReadDrivers;

  useEffect(() => {
    onUploadingChange(isUploading);
  }, [isUploading, onUploadingChange]);
  useEffect(() => () => onUploadingChange(false), [onUploadingChange]);

  const view = async () => {
    try {
      await viewStoredFile(value);
    } catch (error) {
      logger.captureException(error, { source: "safety-mvr-entry.file-view" });
      showApiErrorToast(error, "Couldn't open the MVR.");
    }
  };

  if (value) {
    return (
      <div className="flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 py-1.5">
        <IconAttachment01 className="size-4 shrink-0 text-label-tertiary" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-sm/5 font-medium text-label">
          {name || "The MVR"}
        </span>
        <span
          title={canView ? undefined : "Opening files needs permission to read files and drivers."}
          className="inline-flex"
        >
          <Button
            type="button"
            variant="ghost"
            className="h-8 gap-1 rounded-lg px-2"
            disabled={!canView}
            onClick={() => void view()}
          >
            <IconEye className="size-4" aria-hidden />
            View
          </Button>
        </span>
        <Button
          type="button"
          variant="ghost"
          className="size-8 rounded-lg p-0"
          aria-label="Remove the MVR"
          disabled={disabled}
          onClick={() => onChange("")}
        >
          <IconXClose className="size-4" aria-hidden />
        </Button>
      </div>
    );
  }

  if (!canAttach) {
    return (
      <p className="text-[13px]/5 text-label-secondary">
        Attaching the MVR needs permission to manage tickets — ask an admin. You can still enter the
        convictions.
      </p>
    );
  }

  return (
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
        {isUploading ? "Uploading…" : "Attach the MVR"}
      </Button>
      <span className="text-[13px]/5 text-label-tertiary">
        {driverUuid
          ? "PDF or a photo, up to 25 MB. Filed on the driver."
          : "Pick the driver first."}
      </span>
      <input
        ref={input}
        type="file"
        accept={TICKET_FILE_ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          uploadFile(file, "mvr_report", (uuid) => {
            setUploaded({ uuid, name: file.name });
            onChange(uuid);
          });
        }}
      />
    </div>
  );
}
