import { safetyClaimsApi } from "@/features/claims/api/safety-claims";

/**
 * Claims API facade for the feature public API.
 * Keeps callers inside the feature independent from legacy endpoint paths.
 */
export const claimsApi = {
  list: safetyClaimsApi.list,
  detail: safetyClaimsApi.detail,
  create: safetyClaimsApi.create,
  createAuto: safetyClaimsApi.createAuto,
  update: safetyClaimsApi.update,
  delete: safetyClaimsApi.delete,
};
