import type { InsurancePolicyRead, ReportRead } from "@/shared/api/generated/models";
import {
  fleetInsuranceAuditExport,
  fleetInsuranceReportCsv,
  fleetInsuranceReportDrivers,
  fleetInsuranceReportPdf,
} from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import { readBlobErrorBody, saveObjectUrl } from "@/shared/lib";

import { auditExportFilename, driverScheduleFilename, reportFilename } from "./reports";

/**
 * The report CSV / PDF and the audit export CSV, rendered by the backend on
 * each request. The generated functions are typed `unknown` and don't ask
 * for a blob, so the request passes `responseType: "blob"` itself; an error
 * body then arrives as a Blob too (422 "no covers_units", 404) and is parsed
 * back so `showApiErrorToast` shows the backend's sentence. Never the
 * `ReportRead.file.*` paths — a bare link skips the auth headers. Callers
 * catch and toast.
 */
async function saveBlob(request: Promise<unknown>, filename: string): Promise<void> {
  let blob: Blob;
  try {
    blob = (await request) as Blob;
  } catch (error) {
    await readBlobErrorBody(error);
    throw error;
  }
  const url = URL.createObjectURL(blob);
  try {
    saveObjectUrl(url, filename);
  } finally {
    // Give the browser a tick to start the download before the URL goes.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export const downloadReportCsv = (report: ReportRead) =>
  saveBlob(
    fleetInsuranceReportCsv(report.uuid, { responseType: "blob" }),
    reportFilename(report, "csv"),
  );

export const downloadReportPdf = (report: ReportRead) =>
  saveBlob(
    fleetInsuranceReportPdf(report.uuid, { responseType: "blob" }),
    reportFilename(report, "pdf"),
  );

/** The driver schedule (license numbers, dates of birth). The backend logs every download. */
export const downloadDriverSchedule = (report: ReportRead) =>
  saveBlob(
    fleetInsuranceReportDrivers(report.uuid, { responseType: "blob" }),
    driverScheduleFilename(report),
  );

/** The policy year that starts in `year` (from the coverage's `effective_from`, else Jan 1). */
export const downloadAuditExport = (
  coverage: Pick<InsurancePolicyRead, "uuid" | "insurer_name" | "policy_number" | "kind">,
  year: number,
) =>
  saveBlob(
    fleetInsuranceAuditExport({ coverage: coverage.uuid, year }, { responseType: "blob" }),
    auditExportFilename(coverage, year),
  );
