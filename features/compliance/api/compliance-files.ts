/**
 * Safety Compliance — files within a folder (document category) for one owner.
 */

import { apiClient } from "@/shared/api/client";
import { API_ENDPOINTS } from "@/shared/config/api-endpoints";
import type {
  ComplianceRecordUpsert,
  FileComplianceRead,
  PageFileComplianceRead,
} from "@/shared/api/generated/models";

export async function listComplianceFolderFiles(
  folderUuid: string,
  ownerUuid: string,
): Promise<PageFileComplianceRead> {
  const response = await apiClient.get<PageFileComplianceRead>(
    API_ENDPOINTS.SAFETY_COMPLIANCE.FOLDER_FILES(folderUuid),
    { params: { owner_uuid: ownerUuid } },
  );
  return response.data;
}

/** Upsert a file's compliance record (issue/expiry dates, notes). */
export async function updateComplianceFile(
  fileUuid: string,
  payload: ComplianceRecordUpsert,
): Promise<FileComplianceRead> {
  const response = await apiClient.patch<FileComplianceRead>(
    API_ENDPOINTS.SAFETY_COMPLIANCE.FILE(fileUuid),
    payload,
  );
  return response.data;
}
