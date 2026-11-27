"use client";

import { useMutation, useMutationState } from "@tanstack/react-query";

import { downloadSafetyBlob } from "@/entities/safety";
import { crashesAccidentRegister } from "@/shared/api/generated/crashes/crashes";
import { toIsoDate } from "@/shared/lib/format";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

type RegisterFileFormat = "pdf" | "csv";

/**
 * One key for every register download on the page, so the head's PDF button
 * and the register tab's CSV / PDF buttons see the same run (`pending`) and
 * one press disables them all.
 */
const REGISTER_DOWNLOAD_KEY = ["safety", "crashes", "accident-register-download"] as const;

/**
 * Downloads the accident register as a PDF (with copies of the reports on
 * file appended) or a CSV. The server names it `accident-register-YYYY-MM-DD.*`;
 * the same name is the fallback when `Content-Disposition` isn't readable.
 * A failure is reported by the `MutationCache`; this only picks the toast.
 */
export function useAccidentRegisterDownload(registerCount: number | undefined) {
  const mutation = useMutation({
    mutationKey: REGISTER_DOWNLOAD_KEY,
    mutationFn: (format: RegisterFileFormat) =>
      downloadSafetyBlob(
        (options) => crashesAccidentRegister({ format }, options),
        `accident-register-${toIsoDate(new Date())}.${format}`,
      ),
    onSuccess: (result, format) => {
      const count = result.rowCount ?? registerCount;
      if (format === "pdf" && count !== undefined) {
        showSuccessToast(
          `Downloaded the accident register, ${count} ${count === 1 ? "crash" : "crashes"} with copies of the reports`,
        );
      } else {
        showSuccessToast("Downloaded the accident register");
      }
    },
    onError: (error) => showApiErrorToast(error, "Couldn't download the accident register."),
  });

  // The format of the run in flight, from any instance of this hook.
  const running = useMutationState({
    filters: { mutationKey: REGISTER_DOWNLOAD_KEY, status: "pending" },
    select: (entry) => entry.state.variables as RegisterFileFormat,
  });
  const pending: RegisterFileFormat | null = running[0] ?? null;

  const download = (format: RegisterFileFormat) => {
    if (pending === null) mutation.mutate(format);
  };

  return { download, pending };
}
