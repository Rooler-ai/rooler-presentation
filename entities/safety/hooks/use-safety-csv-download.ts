"use client";

import { useMutation } from "@tanstack/react-query";

import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import {
  downloadSafetyBlob,
  type SafetyBlobDownloadResult,
  type SafetyBlobRequest,
} from "../lib/download-safety-blob";

/**
 * "Download CSV" on a board: saves the backend's `format=csv` stream and
 * toasts. Call with the request builder:
 * `csv.mutate((options) => listViolations({ ...params, format: "csv" }, options))`.
 */
export const useSafetyCsvDownload = ({
  fallbackName,
  errorMessage,
  successMessage,
}: {
  /** Saved-as name when `Content-Disposition` isn't readable. */
  fallbackName: string;
  /** "Couldn't download …" */
  errorMessage: string;
  /** Custom toast line; `null` = no success toast (the caller shows its own). */
  successMessage?: ((result: SafetyBlobDownloadResult) => string) | null;
}) =>
  useMutation({
    mutationFn: (request: SafetyBlobRequest) => downloadSafetyBlob(request, fallbackName),
    onSuccess: (result) => {
      if (successMessage === null) return;
      if (successMessage) {
        showSuccessToast(successMessage(result));
        return;
      }
      const { filename, rowCount } = result;
      showSuccessToast(
        rowCount === null
          ? `Downloaded ${filename}`
          : `Downloaded ${filename}, ${rowCount} ${rowCount === 1 ? "row" : "rows"}`,
      );
    },
    onError: (error) => showApiErrorToast(error, errorMessage),
  });
