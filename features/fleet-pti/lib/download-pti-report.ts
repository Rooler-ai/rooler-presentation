import { saveObjectUrl } from "@/shared/lib";
import { fleetPtiOccurrenceApi } from "../api/requests";
import type { PTIOccurrenceRead } from "../model/types";

/**
 * The name the backend gives the report (`Content-Disposition`), rebuilt here because the
 * request layer hands back the body only: `PTI-007210-HAYDER-AlDABBAGH-2026-09-30.pdf` —
 * the reference number, the driver's name with its spaces as dashes, the due date.
 */
export function ptiReportFilename(
  occurrence: Pick<PTIOccurrenceRead, "reference_number" | "driver" | "due_date" | "uuid">,
): string {
  const parts = [
    occurrence.reference_number?.trim() || `PTI-${occurrence.uuid.slice(0, 8)}`,
    occurrence.driver?.full_name?.trim().replace(/\s+/g, "-") || null,
    occurrence.due_date,
  ].filter(Boolean);
  return `${parts.join("-")}.pdf`;
}

/**
 * Fetch one inspection's report (`GET …/report.pdf`, with the driver's photos) and save
 * it under its own name. The endpoint needs the auth headers, so a plain link cannot do it.
 */
export async function downloadPtiReport(
  occurrence: Parameters<typeof ptiReportFilename>[0],
): Promise<void> {
  const blob = await fleetPtiOccurrenceApi.reportPdf(occurrence.uuid);
  const url = URL.createObjectURL(blob);
  try {
    saveObjectUrl(url, ptiReportFilename(occurrence));
  } finally {
    URL.revokeObjectURL(url);
  }
}
