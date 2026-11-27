"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { hrHiringCasesDownloadCaseApplicationPdf } from "@/shared/api/generated/hr-hiring-cases/hr-hiring-cases";
import { readBlobErrorBody, saveObjectUrl } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { hrCandidatesKeys } from "../api/query-keys";
import { applicationPdfFilename } from "../lib/application-downloads";
import type { ApplicationPdfFormat } from "../model/candidate-application";

/** What a toolbar click downloads; `version` = a specific signed version, else the latest. */
export type ApplicationDownload = {
  kind: "application";
  format: ApplicationPdfFormat;
  version?: number;
};

/** The route answers the PDF bytes (`Content-Disposition: attachment`), typed `void` by the client. */
async function fetchPdf(request: () => Promise<unknown>): Promise<Blob> {
  try {
    return (await request()) as Blob;
  } catch (error) {
    await readBlobErrorBody(error);
    throw error;
  }
}

/**
 * The Application tab's download, saved under a dated name:
 * `GET …/application.pdf?format=&version=` (`hiring_application:read`) — 409
 * "There is no signed application yet". (The signed consents are downloaded
 * from the Pipeline's Consents step.)
 *
 * The first render of a version's full PDF files it in the Documents grid's
 * "Driver application" slot, so that grid refetches after one.
 */
export function useCandidateApplicationDownload(candidateUuid: string, candidateName: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (download: ApplicationDownload) => {
      const blob = await fetchPdf(() =>
        hrHiringCasesDownloadCaseApplicationPdf(
          candidateUuid,
          { format: download.format, version: download.version },
          { responseType: "blob" },
        ),
      );
      const filename = applicationPdfFilename({
        name: candidateName,
        format: download.format,
        version: download.version,
      });
      const url = URL.createObjectURL(blob);
      try {
        saveObjectUrl(url, filename);
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    onSuccess: (_, download) => {
      if (download.format === "regular") {
        void queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.documentsGrid(scopeKey, candidateUuid),
        });
      }
    },
    onError: (error) => showApiErrorToast(error, "Couldn't download the application."),
  });
}
