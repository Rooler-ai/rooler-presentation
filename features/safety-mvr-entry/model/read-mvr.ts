import { DOCUMENT_READ_TIMEOUT_MS } from "@/entities/safety";
import type { MvrExtractRead } from "@/shared/api/generated/models";
import { safetyTicketsExtractMvr } from "@/shared/api/generated/safety-tickets/safety-tickets";
import type { MvrEntryFormValues } from "@/shared/schemas";

import { mvrEntryFormDefaults } from "./mvr-entry";
import { mvrExtractToFormPatch } from "./mvr-extract";

/** `POST /safety/citations/from-mvr/extract` — the MVR PDF, or 1–6 photos of its pages, for one driver. */
export const readMvr = (files: File[], driverUuid: string) =>
  safetyTicketsExtractMvr(
    { file: files, driver_uuid: driverUuid },
    { timeout: DOCUMENT_READ_TIMEOUT_MS },
  );

/** The MVR file a read stored on the driver (`useSafetyDocumentRead` tracks it until the save). */
export const mvrFilesOf = (read: MvrExtractRead): readonly string[] =>
  read.report_file_uuid ? [read.report_file_uuid] : [];

/**
 * The read → the Enter MVR form's defaults on the Auto tab's review step: the
 * company and driver the file was read for, then the MVR's date and state,
 * the license kind it shows, the stored file and the conviction lines
 * (`mvrExtractToFormPatch`). Whether the license is valid and the four checks
 * are never filled (counsel Q8).
 */
export function mvrReadToDefaults(
  read: MvrExtractRead,
  { companyUuid, driverUuid }: { companyUuid: string; driverUuid: string },
): MvrEntryFormValues {
  const base: MvrEntryFormValues = {
    ...mvrEntryFormDefaults(),
    company_uuid: companyUuid,
    driver_uuid: driverUuid,
  };
  return { ...base, ...mvrExtractToFormPatch(read, base) };
}
