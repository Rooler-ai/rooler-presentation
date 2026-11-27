"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringDocumentsDocumentUrl,
  hrHiringDocumentsUploadDocument,
} from "@/shared/api/generated/hr-hiring-documents/hr-hiring-documents";
import { downloadFromSignedUrl } from "@/shared/lib/download-file";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * A qualification-file slot's file actions (Documents tab, the slot modal of
 * Figma 5538:80359). The hiring case is the candidate row, so the candidate's
 * uuid is the `hiring_case_uuid`. After an upload the grid
 * (`useCandidateDocumentsGridQuery`) and the hiring case refetch — a filed
 * document can clear a blocker or move a step.
 */

/**
 * Put a file into a slot (`POST /hr/hiring/documents/upload`, multipart) — a
 * new version when the slot already holds one. `expiryDate` (ISO
 * `yyyy-mm-dd`, optional) goes out as `expiry_date` — only slots that expire
 * (the CDL, the medical card) offer it; left empty, the backend reads it off
 * the document itself. Hired cases take uploads too: the driver's documents
 * keep landing on the case they were hired from.
 */
export function useUploadSlotDocumentMutation(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      docType,
      file,
      expiryDate,
    }: {
      docType: string;
      file: File;
      expiryDate?: string;
    }) =>
      hrHiringDocumentsUploadDocument({
        hiring_case_uuid: candidateUuid,
        doc_type: docType,
        file,
        expiry_date: expiryDate || undefined,
      }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.documentsGrid(scopeKey, candidateUuid),
        }),
        queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
        }),
      ]),
  });
}

/**
 * View or save a slot's file through a 15-minute signed link: View opens it in
 * a new tab, Download navigates to the `download=true` link (never a fetch of
 * the signed URL — see `downloadFromSignedUrl`). Call it straight from the
 * click handler. Throws what the link request threw — the caller toasts it.
 */
export async function openSlotDocument(documentUuid: string, mode: "view" | "download") {
  // A tab opened after an `await` is a popup the browser may block: open it
  // while the click is still the user's, point it at the link once signed.
  const tab = mode === "view" ? window.open("", "_blank") : null;
  if (tab) tab.opener = null;
  try {
    const { url } = await hrHiringDocumentsDocumentUrl(documentUuid, {
      download: mode === "download",
    });
    if (mode === "download") downloadFromSignedUrl(url);
    else if (tab) tab.location.href = url;
  } catch (error) {
    tab?.close();
    throw error;
  }
}
