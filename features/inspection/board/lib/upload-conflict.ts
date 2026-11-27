import { isAxiosError } from "axios";

/** The upload's 409 "Already on file" body (handoff 01, `POST /inspections/auto`). */
export interface AlreadyOnFile {
  message: string;
  inspectionUuid: string | null;
  reportNumber: string | null;
  /** True: the files were attached to the FMCSA-only row, now `both` — a success. */
  linkedUpload: boolean;
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/**
 * Read the "Already on file" 409 off an upload error, or null for any other
 * error. The fields may sit in `detail` (FastAPI) or at the top level.
 */
export const readAlreadyOnFile = (error: unknown): AlreadyOnFile | null => {
  if (!isAxiosError(error) || error.response?.status !== 409) return null;
  const data = asRecord(error.response.data);
  const body = asRecord(data?.detail) ?? data;
  if (!body) return null;
  const { message, inspection_uuid, report_number, linked_upload } = body;
  if (typeof inspection_uuid !== "string" && typeof linked_upload !== "boolean") return null;
  return {
    message: typeof message === "string" && message.trim() ? message : "Already on file",
    inspectionUuid: typeof inspection_uuid === "string" ? inspection_uuid : null,
    reportNumber: typeof report_number === "string" ? report_number : null,
    linkedUpload: linked_upload === true,
  };
};
