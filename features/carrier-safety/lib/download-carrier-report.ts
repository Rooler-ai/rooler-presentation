import { saveObjectUrl } from "@/shared/lib";

import { carrierSafetyApi } from "../api/carriers";

/**
 * The name the backend gives the report (`Content-Disposition`), rebuilt here
 * because the request layer hands back the body only.
 */
export function carrierReportFilename(dotNumber: string): string {
  return `carrier-${dotNumber}-report.pdf`;
}

/**
 * Fetch the 6-page carrier report (§20, `GET /carriers/{dot}/report.pdf`) and
 * save it. The endpoint needs the auth headers, so a plain link cannot do it.
 * Takes 2–5 s; throws whatever the request threw.
 */
export async function downloadCarrierReport(dotNumber: string): Promise<void> {
  const blob = await carrierSafetyApi.getReportPdf(dotNumber);
  const url = URL.createObjectURL(blob);
  try {
    saveObjectUrl(url, carrierReportFilename(dotNumber));
  } finally {
    URL.revokeObjectURL(url);
  }
}
