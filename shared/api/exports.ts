import { API_ENDPOINTS } from "@/shared/config/api-endpoints";
import { apiClient } from "./client";
import type {
  ExportableTableInfo,
  CreateExportRequest,
  ExportJobAccepted,
} from "@/shared/api/generated/models";

/**
 * Data Export API Service
 */
export const exportsApi = {
  /**
   * Get list of exportable tables and their metadata
   */
  getTables: async (): Promise<ExportableTableInfo[]> => {
    const response = await apiClient.get<ExportableTableInfo[]>(API_ENDPOINTS.EXPORTS.TABLES);
    return response.data;
  },

  /**
   * Create a new export job for a specific table
   */
  createJob: async (tableKey: string, request: CreateExportRequest): Promise<ExportJobAccepted> => {
    const response = await apiClient.post<ExportJobAccepted>(
      API_ENDPOINTS.EXPORTS.CREATE_JOB(tableKey),
      request,
    );
    return response.data;
  },

  /**
   * Get the stream URL for a specific job (useful for live progress)
   */
  getStreamUrl: (jobUuid: string): string => {
    const baseUrl = apiClient.defaults.baseURL || "";
    const cleanBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    const path = API_ENDPOINTS.EXPORTS.JOB_STREAM(jobUuid).replace(/^\//, "");
    return `${cleanBaseUrl}${path}`;
  },
};
