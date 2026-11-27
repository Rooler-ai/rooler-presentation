"use client";

import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";

import { safetyTicketsUploadTicketFile } from "@/shared/api/generated/safety-tickets/safety-tickets";
import type { BodySafetyTicketsUploadTicketFilePurpose } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showErrorToast } from "@/shared/ui";

export type TicketFilePurpose = BodySafetyTicketsUploadTicketFilePurpose;

/** `POST /safety/ticket-files` refuses anything over 25 MB. */
export const TICKET_FILE_MAX_BYTES = 25 * 1024 * 1024;

/** What the ticket / proof / letter / MVR pickers accept. */
export const TICKET_FILE_ACCEPT = "application/pdf,image/*";

/**
 * Upload one Safety file for a driver: a ticket photo, court proof, signed
 * paper notice, state letter, proof of reinstatement, MVR report, CDL
 * disqualification evidence or learner's permit (`POST /safety/ticket-files`,
 * company sites + Safety 14 follow-ups, item 1). Hands back the file's uuid
 * for the matching `*_file_uuid` field.
 *
 * Allowed with `citation:manage` or `cdl_disqualification:record`: `canAttach`
 * says whether to offer the picker at all. Over 25 MB is refused before
 * uploading. A result is dropped when the form's driver changed while the
 * upload ran, so driver A's file never lands on driver B's record.
 */
export function useTicketFileUpload(driverUuid: string) {
  const canManageTickets = useCan(PERMISSIONS.CITATION_MANAGE);
  const canRecordDisqualifications = useCan(PERMISSIONS.CDL_DISQUALIFICATION_RECORD);
  const canAttach = canManageTickets || canRecordDisqualifications;
  const currentDriver = useRef(driverUuid);
  useEffect(() => {
    currentDriver.current = driverUuid;
  }, [driverUuid]);

  const upload = useMutation({
    mutationFn: (vars: { file: File; driverUuid: string; purpose: TicketFilePurpose }) =>
      safetyTicketsUploadTicketFile({
        file: vars.file,
        driver_uuid: vars.driverUuid,
        purpose: vars.purpose,
      }),
  });

  const uploadFile = useCallback(
    (file: File, purpose: TicketFilePurpose, onUploaded: (fileUuid: string) => void) => {
      if (!canAttach || !driverUuid) return;
      if (file.size > TICKET_FILE_MAX_BYTES) {
        showErrorToast("The file is over 25 MB — pick a smaller file.");
        return;
      }
      const startedFor = driverUuid;
      upload.mutate(
        { file, driverUuid: startedFor, purpose },
        {
          onSuccess: (read) => {
            if (startedFor !== currentDriver.current) return;
            onUploaded(read.uuid);
          },
          onError: (error) => showApiErrorToast(error, "Couldn't upload the file"),
        },
      );
    },
    [upload, driverUuid, canAttach],
  );

  return { uploadFile, isUploading: upload.isPending, canAttach };
}
