"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

import {
  documentSlotsKeys,
  openDocumentFile,
  useUploadDocumentMutation,
} from "@/entities/document-slots";
import type { DocumentSlotsRead } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast, showErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconEye, IconTrash01, IconUpload01 } from "@/shared/ui/icons";

import { LEASE_FILE_MAX_BYTES, pickUploadedLeaseFile } from "../lib/lease-file";

export interface LeaseFileFieldProps {
  driverUuid: string;
  /** `ChargeBackItemIn.lease_file_uuid` — the page this item's lease clause was scanned from. */
  value: string | null;
  onChange: (fileUuid: string | null) => void;
  disabled?: boolean;
}

/**
 * The charge-back row's `lease_file_uuid` picker: no dedicated upload endpoint
 * exists for it (handoff safety 12 §8), so a picked file lands in the driver's
 * Documents tab "Other files" the same way `OtherFilesCard` uploads one
 * (`useUploadDocumentMutation`, no `slot_code`/`folder_uuid`). The upload answers
 * with the whole tab, not the new file, so the new file is the one missing from
 * the tab as cached before the upload (`pickUploadedLeaseFile`) — not blindly
 * `other_files[0]`, which a concurrent upload could take. Over 50 MB is refused
 * before uploading (the backend's cap). Viewing
 * an already-attached file reuses `openDocumentFile`, which a driver's files
 * route through the document-slots signed-url endpoint rather than the plain
 * File Manager one.
 */
export function LeaseFileField({ driverUuid, value, onChange, disabled }: LeaseFileFieldProps) {
  const owner = { type: "driver", uuid: driverUuid } as const;
  const upload = useUploadDocumentMutation(owner);
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const inputRef = useRef<HTMLInputElement>(null);

  const onPick = (file: File | undefined) => {
    if (!file) return;
    if (file.size > LEASE_FILE_MAX_BYTES) {
      showErrorToast("The lease file is over 50 MB — pick a smaller file.");
      return;
    }
    // The tab as cached before the upload (absent if the Documents tab was never opened).
    const before = queryClient.getQueryData<DocumentSlotsRead>(
      documentSlotsKeys.tab(scopeKey, owner),
    );
    const previousUuids = before
      ? new Set((before.other_files ?? []).map((existing) => existing.uuid))
      : undefined;
    upload.mutate(
      { files: [file] },
      {
        onSuccess: (tab) => {
          const uploadedUuid = pickUploadedLeaseFile(tab, file.name, previousUuids);
          if (uploadedUuid) onChange(uploadedUuid);
          else showErrorToast("The lease file was uploaded but couldn't be attached — try again.");
        },
        onError: (error) => showApiErrorToast(error, "Couldn't upload the lease file."),
      },
    );
  };

  const busy = disabled || upload.isPending;

  return (
    <div className="flex items-center gap-1">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/*"
        className="hidden"
        onChange={(event) => {
          onPick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {value ? (
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 px-2.5"
            disabled={busy}
            onClick={() =>
              void openDocumentFile({ type: "driver", uuid: driverUuid }, value, "view").catch(
                (error: unknown) => showApiErrorToast(error, "Couldn't open the lease file."),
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
            aria-label="Remove the lease file"
            disabled={busy}
            onClick={() => onChange(null)}
          >
            <IconTrash01 className="size-4" aria-hidden />
          </Button>
        </>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 px-2.5"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {upload.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <IconUpload01 className="size-4" aria-hidden />
          )}
          {upload.isPending ? "Uploading…" : "Attach"}
        </Button>
      )}
    </div>
  );
}
