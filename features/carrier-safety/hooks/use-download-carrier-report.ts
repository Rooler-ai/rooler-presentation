import { useMutation } from "@tanstack/react-query";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { downloadCarrierReport } from "../lib/download-carrier-report";

/**
 * §20 "Report" button: fetches the PDF with the auth headers and saves it as
 * `carrier-{dot}-report.pdf`. It takes 2–5 s — show `isPending` on the button.
 * Call `mutate(dotNumber)`.
 */
export function useDownloadCarrierReportMutation() {
  return useMutation({
    mutationKey: ["carrier-safety", "report-pdf"],
    mutationFn: (dotNumber: string) => downloadCarrierReport(dotNumber),
    onError: (error) => showApiErrorToast(error, "Couldn't download the carrier report."),
  });
}
