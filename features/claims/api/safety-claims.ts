/**
 * Safety Claims API Endpoints
 */

import { apiClient } from "@/shared/api/client";
import { claimsCreateClaimAuto } from "@/shared/api/generated/claims/claims";
import { API_ENDPOINTS } from "@/shared/config/api-endpoints";
import type {
  BodyClaimsCreateClaimAuto,
  ClaimRead as SafetyClaim,
  ClaimsListClaimsParams as SafetyClaimsListParams,
  PageClaimRead as SafetyClaimsListResponse,
  ClaimUpdate as SafetyClaimPayload,
  ClaimCreate as SafetyClaimCreatePayload,
} from "@/shared/api/generated/models";

export async function listSafetyClaims(
  params?: SafetyClaimsListParams,
): Promise<SafetyClaimsListResponse> {
  const query: Record<string, string> = {};
  if (params?.page != null) query.page = params.page.toString();
  if (params?.limit != null) query.limit = params.limit.toString();
  if (params?.search != null) query.search = params.search;
  // Unified list envelope: `sort` is a "field:dir" CSV, filters a JSON object —
  // see `GET /safety/claims/query-config` for the fields it accepts.
  if (params?.sort != null) query.sort = params.sort;
  if (params?.filters != null) query.filters = params.filters;

  const response = await apiClient.get<SafetyClaimsListResponse>(API_ENDPOINTS.SAFETY_CLAIMS.LIST, {
    params: query,
  });
  return response.data;
}

export async function getSafetyClaimDetail(uuid: string): Promise<SafetyClaim> {
  const response = await apiClient.get<SafetyClaim>(API_ENDPOINTS.SAFETY_CLAIMS.DETAIL(uuid));
  return response.data;
}

export async function createSafetyClaim(body: SafetyClaimCreatePayload): Promise<SafetyClaim> {
  const response = await apiClient.post<SafetyClaim>(API_ENDPOINTS.SAFETY_CLAIMS.CREATE, body);
  return response.data;
}

export async function updateSafetyClaim(
  uuid: string,
  body: SafetyClaimPayload,
): Promise<SafetyClaim> {
  const response = await apiClient.patch<SafetyClaim>(
    API_ENDPOINTS.SAFETY_CLAIMS.UPDATE(uuid),
    body,
  );
  return response.data;
}

export async function deleteSafetyClaim(uuid: string): Promise<void> {
  await apiClient.delete(API_ENDPOINTS.SAFETY_CLAIMS.DELETE(uuid));
}

/**
 * AI extraction: POST the document(s) and let the backend read the claim
 * header off them. Goes through the generated client rather than `apiClient` —
 * the multipart body (repeated `files` parts plus the optional overrides) is
 * exactly what orval's form-data mutator already builds.
 */
/**
 * `POST /claims/auto` also takes `crash_uuid` (the claim joins that crash's
 * incident file; an unknown crash is 400 "crash_uuid not found"). The generated
 * body doesn't list it until dev's OpenAPI does; `customFormData` sends every
 * defined key, so it goes out as a form field either way.
 */
export type ClaimAutoCreateBody = BodyClaimsCreateClaimAuto & { crash_uuid?: string };

export async function createSafetyClaimAuto(body: ClaimAutoCreateBody): Promise<SafetyClaim> {
  return claimsCreateClaimAuto(body);
}

export const safetyClaimsApi = {
  list: listSafetyClaims,
  detail: getSafetyClaimDetail,
  create: createSafetyClaim,
  createAuto: createSafetyClaimAuto,
  update: updateSafetyClaim,
  delete: deleteSafetyClaim,
};
